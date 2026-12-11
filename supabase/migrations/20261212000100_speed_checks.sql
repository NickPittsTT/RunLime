-- Phase 6.1: speed checks for leaderboards (and, from 6.2, community times), one admin review queue, verified runners.
-- Tiers (CLAUDE.md guardrail, owner 2026-10-15): the average pace and every 1 km split at or slower than
-- speed.accept_pace_sec_per_km (3:00) -> counted; faster than that but not faster than speed.reject_pace_sec_per_km (2:35)
-- -> admin review, excluded until approved; anything faster than 2:35 -> not counted (the run stays in the runner's history).
-- Verified runners skip the review tier only. Admin review sees pace and split numbers, never routes.

insert into public.app_settings (key, value, is_public, description) values
  ('speed.accept_pace_sec_per_km', '180', true, 'Leaderboards and community times: runs whose average and every 1 km split are this pace or slower count automatically (3:00 /km).'),
  ('speed.reject_pace_sec_per_km', '155', true, 'Leaderboards and community times: any average or split faster than this pace is not counted (2:35 /km). Between this and the accept pace goes to admin review.')
on conflict (key) do nothing;
-- Replaced by speed.reject_pace_sec_per_km (one setting for both boards). Nothing reads it.
delete from public.app_settings where key = 'community.pace_limit_sec_per_km';

-- Verified runners (D8: admin judgement with a required note; audited, the note is the audit reason).
create table public.verified_runners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 5 and 500),
  verified_at timestamptz not null default now(),
  verified_by uuid references auth.users (id) on delete set null
);
alter table public.verified_runners enable row level security;
create policy "verified runners: admins read" on public.verified_runners for select to authenticated using (public.is_admin());
grant select on public.verified_runners to authenticated;
create trigger audit_verified_runners after insert or update or delete on public.verified_runners
  for each row execute function audit.capture('', 'verified_at', 'user_id');

create function public.is_verified_runner(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.verified_runners where user_id = p_user)
$$;
revoke execute on function public.is_verified_runner(uuid) from public, anon, authenticated;

-- The one tier rule, shared by runs (6.1) and community times (6.2).
-- p_paces: the average pace and every split, in seconds per km. Nulls and zeros are ignored.
create function public.speed_tier(p_paces integer[], p_user uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_fastest int := (select min(x) from unnest(p_paces) x where x > 0);
begin
  if v_fastest is null or v_fastest >= public.setting_int('speed.accept_pace_sec_per_km', 180) then
    return 'counted';
  elsif v_fastest < public.setting_int('speed.reject_pace_sec_per_km', 155) then
    return 'rejected';
  elsif public.is_verified_runner(p_user) then
    return 'counted';
  end if;
  return 'review';
end $$;
revoke execute on function public.speed_tier(integer[], uuid) from public, anon, authenticated;

-- counted / approved count; review waits; excluded (admin) and rejected (automatic) never count.
alter table public.runs
  add column speed_status text not null default 'counted'
    check (speed_status in ('counted', 'review', 'approved', 'excluded', 'rejected')),
  add column speed_reviewed_at timestamptz,
  add column speed_reviewed_by uuid references auth.users (id) on delete set null,
  add column speed_review_note text check (speed_review_note is null or char_length(speed_review_note) <= 500);
create index runs_speed_review on public.runs (created_at) where speed_status = 'review';

create function public.runs_set_speed_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_paces int[];
begin
  if tg_op = 'UPDATE'
     and new.splits is not distinct from old.splits and new.avg_pace_sec_per_km is not distinct from old.avg_pace_sec_per_km
     and new.distance_m = old.distance_m and new.moving_seconds = old.moving_seconds then
    return new;
  end if;
  -- The phone's average and splits, plus the average worked out here from distance and moving time
  -- (so a wrong average from the phone can't slip past).
  select array_agg(x) into v_paces from (
    select new.avg_pace_sec_per_km x
    union all select case when new.distance_m >= 100 then round(new.moving_seconds * 1000.0 / new.distance_m)::int end
    union all select (s #>> '{}')::int from jsonb_array_elements(new.splits) s where jsonb_typeof(s) = 'number') p;
  new.speed_status := public.speed_tier(v_paces, new.user_id);
  new.speed_reviewed_at := null;
  new.speed_reviewed_by := null;
  new.speed_review_note := null;
  return new;
end $$;
create trigger runs_speed_status before insert or update of splits, avg_pace_sec_per_km, distance_m, moving_seconds on public.runs
  for each row execute function public.runs_set_speed_status();
revoke execute on function public.runs_set_speed_status() from public, anon, authenticated;

-- Existing runs get their tier now.
update public.runs set speed_status = public.speed_tier(
  array(select avg_pace_sec_per_km union all select case when distance_m >= 100 then round(moving_seconds * 1000.0 / distance_m)::int end
        union all select (s #>> '{}')::int from jsonb_array_elements(splits) s where jsonb_typeof(s) = 'number'), user_id);

-- Admin decisions are audited (the note is the reason). Only decisions are logged, not every saved run.
create trigger audit_runs_speed_decision after update of speed_status on public.runs
  for each row when (new.speed_status in ('approved', 'excluded') and old.speed_status is distinct from new.speed_status)
  execute function audit.capture('id', 'id,speed_status,speed_reviewed_at', 'user_id');

-- The review queue: pace and split numbers only. Never the route, the start point or device details.
create function public.admin_speed_review_queue() returns table (
  kind text, id uuid, user_id uuid, display_name text, started_at timestamptz, distance_m integer,
  moving_seconds integer, avg_pace_sec_per_km integer, splits jsonb, race_name text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select 'run'::text, r.id, r.user_id, p.display_name, r.started_at, r.distance_m, r.moving_seconds, r.avg_pace_sec_per_km,
           r.splits, e.name, r.created_at
      from public.runs r
      join public.profiles p on p.id = r.user_id
      left join public.events e on e.id = r.event_id
     where r.speed_status = 'review'
     order by r.created_at;
end $$;
revoke execute on function public.admin_speed_review_queue() from public, anon;
grant execute on function public.admin_speed_review_queue() to authenticated;

create function public.review_run_speed(p_run uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(v_note) < 3 or char_length(v_note) > 500 then
    raise exception 'Add a short note (3 to 500 characters)' using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', v_note, true);
  update public.runs
     set speed_status = case when p_approve then 'approved' else 'excluded' end,
         speed_reviewed_at = now(), speed_reviewed_by = auth.uid(), speed_review_note = v_note
   where id = p_run and speed_status = 'review';
  if not found then
    raise exception 'This run is not waiting for review' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.review_run_speed(uuid, boolean, text) from public, anon;
grant execute on function public.review_run_speed(uuid, boolean, text) to authenticated;

-- Verify or un-verify a runner. Verifying also counts their runs that are waiting for review
-- (the review tier is the only thing verification skips; rejected runs stay rejected).
create function public.set_verified_runner(p_user uuid, p_verified boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(v_note) < 5 or char_length(v_note) > 500 then
    raise exception 'Add a note saying why (5 to 500 characters)' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  perform set_config('runlime.audit_reason', v_note, true);
  if p_verified then
    insert into public.verified_runners (user_id, note, verified_by) values (p_user, v_note, auth.uid())
    on conflict (user_id) do update set note = excluded.note, verified_at = now(), verified_by = excluded.verified_by;
    update public.runs set speed_status = 'approved', speed_reviewed_at = now(), speed_reviewed_by = auth.uid(),
                           speed_review_note = 'Verified runner'
     where user_id = p_user and speed_status = 'review';
  else
    delete from public.verified_runners where user_id = p_user;
  end if;
end $$;
revoke execute on function public.set_verified_runner(uuid, boolean, text) from public, anon;
grant execute on function public.set_verified_runner(uuid, boolean, text) to authenticated;

-- Admin overview badge.
create function public.admin_speed_review_count() returns integer
language sql stable security definer set search_path = '' as $$
  select case when public.is_admin() then (select count(*)::int from public.runs where speed_status = 'review') else 0 end
$$;
revoke execute on function public.admin_speed_review_count() from public, anon;
grant execute on function public.admin_speed_review_count() to authenticated;
