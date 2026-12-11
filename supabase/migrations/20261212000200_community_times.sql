-- Phase 6.2: community times. After a GPS check-in, a runner can share a time to the race's board:
-- Tracked (from a run linked to the race) or Typed in (D3: allowed, needs a check-in, never counts on leaderboards).
-- Same speed tiers as leaderboards (speed_tier), one review queue; flagged times are hidden until approved.
-- Withdraw at any time (deletes it). Report a time / block a person. Disclaimer always shown; no prizes.
-- The board is visible to everyone signed in, never signed out (D4). Name: nickname if set, else display name (D5).

insert into public.app_settings (key, value, is_public, description) values
  ('community.share_window_days', '14', true, 'Community times: a time can be shared up to this many days after the race starts.'),
  ('community.tracked_min_distance_percent', '90', true, 'Community times: a tracked run must cover at least this share of the race distance.')
on conflict (key) do nothing;

create table public.community_times (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- A postponement deletes check-ins (20261211000100), and with them the times shared from them.
  check_in_id uuid not null references public.check_ins (id) on delete cascade,
  distance_km numeric(5, 2) not null check (distance_km > 0 and distance_km <= 100),
  source text not null check (source in ('tracked', 'typed')),
  -- Tracked: deleting the run withdraws the time.
  run_id uuid references public.runs (id) on delete cascade,
  time_seconds integer not null check (time_seconds between 60 and 86400),
  splits jsonb not null default '[]' check (jsonb_typeof(splits) = 'array'),
  speed_status text not null check (speed_status in ('counted', 'review', 'approved', 'excluded', 'rejected')),
  speed_reviewed_at timestamptz,
  speed_reviewed_by uuid references auth.users (id) on delete set null,
  speed_review_note text check (speed_review_note is null or char_length(speed_review_note) <= 500),
  created_at timestamptz not null default now(),
  unique (event_id, user_id, distance_km),
  check ((source = 'tracked') = (run_id is not null))
);
create index community_times_event on public.community_times (event_id, distance_km, time_seconds);
create index community_times_review on public.community_times (created_at) where speed_status = 'review';
alter table public.community_times enable row level security;
-- No direct access: the board, sharing and withdrawing go through the functions below.

create trigger audit_community_times_decision after update of speed_status on public.community_times
  for each row when (new.speed_status in ('approved', 'excluded') and old.speed_status is distinct from new.speed_status)
  execute function audit.capture('id', 'id,event_id,source,distance_km,time_seconds,speed_status,speed_reviewed_at', 'user_id');

-- Share (or replace) a time for one of the race's distances.
create function public.share_community_time(p_event uuid, p_distance_km numeric, p_source text, p_run uuid default null,
                                            p_time_seconds integer default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_event public.events;
  v_ci public.check_ins;
  v_run public.runs;
  v_time int;
  v_splits jsonb := '[]';
  v_paces int[];
  v_id uuid;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select * into v_event from public.events where id = p_event;
  if v_event.id is null or v_event.status not in ('published', 'postponed') then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  select * into v_ci from public.check_ins where event_id = p_event and user_id = v_uid;
  if v_ci.id is null then
    raise exception 'Check in at the race first: only runners who checked in can share a time' using errcode = '42501';
  end if;
  if now() < v_event.starts_at then
    raise exception 'You can share a time once the race has started' using errcode = '22023';
  end if;
  if now() > v_event.starts_at + make_interval(days => public.setting_int('community.share_window_days', 14)) then
    raise exception 'Sharing for this race has closed' using errcode = '22023';
  end if;
  if not exists (select 1 from public.event_distances where event_id = p_event and distance_km = p_distance_km) then
    raise exception 'Choose one of the race''s distances' using errcode = '22023';
  end if;
  if p_source = 'tracked' then
    select * into v_run from public.runs where id = p_run and user_id = v_uid and event_id = p_event;
    if v_run.id is null then
      raise exception 'Choose a run linked to this race' using errcode = '22023';
    end if;
    if v_run.distance_m < p_distance_km * 10 * public.setting_int('community.tracked_min_distance_percent', 90) then
      raise exception 'This run is shorter than the race distance. Share it as a typed-in time instead' using errcode = '22023';
    end if;
    v_time := v_run.moving_seconds;
    v_splits := v_run.splits;
    v_paces := array(select v_run.avg_pace_sec_per_km
                     union all select (s #>> '{}')::int from jsonb_array_elements(v_run.splits) s where jsonb_typeof(s) = 'number');
  elsif p_source = 'typed' then
    v_time := p_time_seconds;
    if p_run is not null then
      raise exception 'A typed-in time has no run' using errcode = '22023';
    end if;
  else
    raise exception 'Choose Tracked or Typed in' using errcode = '22023';
  end if;
  if v_time is null or v_time < 60 or v_time > 86400 then
    raise exception 'Enter a time between 1 minute and 24 hours' using errcode = '22023';
  end if;
  v_paces := coalesce(v_paces, '{}') || round(v_time / p_distance_km)::int;

  insert into public.community_times (event_id, user_id, check_in_id, distance_km, source, run_id, time_seconds, splits, speed_status)
  values (p_event, v_uid, v_ci.id, p_distance_km, p_source, case when p_source = 'tracked' then p_run end, v_time, v_splits,
          public.speed_tier(v_paces, v_uid))
  on conflict (event_id, user_id, distance_km) do update set
    check_in_id = excluded.check_in_id, source = excluded.source, run_id = excluded.run_id, time_seconds = excluded.time_seconds,
    splits = excluded.splits, speed_status = excluded.speed_status, speed_reviewed_at = null, speed_reviewed_by = null,
    speed_review_note = null, created_at = now()
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.share_community_time(uuid, numeric, text, uuid, integer) from public, anon;
grant execute on function public.share_community_time(uuid, numeric, text, uuid, integer) to authenticated;

create function public.withdraw_community_time(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  delete from public.community_times where id = p_id and user_id = auth.uid();
  if not found then
    raise exception 'Time not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.withdraw_community_time(uuid) from public, anon;
grant execute on function public.withdraw_community_time(uuid) to authenticated;

-- The race's board: counted and approved times, plus the runner's own time whatever its status (with that status).
-- People blocked either way are hidden from each other. Signed-in only (D4).
create function public.community_board(p_event uuid) returns table (
  id uuid, user_id uuid, name text, distance_km numeric, source text, time_seconds integer, pace_sec_per_km integer,
  is_mine boolean, status text, shared_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  return query
    select t.id, t.user_id, coalesce(p.nickname, p.display_name), t.distance_km, t.source, t.time_seconds,
           round(t.time_seconds / t.distance_km)::int, t.user_id = v_uid,
           case when t.user_id = v_uid then t.speed_status end, t.created_at
      from public.community_times t
      join public.profiles p on p.id = t.user_id
      join public.events e on e.id = t.event_id
     where t.event_id = p_event
       and e.status in ('published', 'postponed')
       and (t.user_id = v_uid or (t.speed_status in ('counted', 'approved') and not public.is_blocked_between(v_uid, t.user_id)))
     order by t.distance_km, t.time_seconds, t.created_at;
end $$;
revoke execute on function public.community_board(uuid) from public, anon;
grant execute on function public.community_board(uuid) to authenticated;

-- What the runner can share for a race: checked in?, window open?, distances, and their runs linked to it.
create function public.my_community_share_options(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_event public.events;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into v_event from public.events where id = p_event;
  if v_event.id is null then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'checked_in', exists (select 1 from public.check_ins where event_id = p_event and user_id = v_uid),
    'open', now() >= v_event.starts_at and now() <= v_event.starts_at + make_interval(days => public.setting_int('community.share_window_days', 14)),
    'distances', (select coalesce(jsonb_agg(jsonb_build_object('km', d.distance_km, 'label', d.label) order by d.distance_km), '[]'::jsonb)
                    from public.event_distances d where d.event_id = p_event),
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'started_at', r.started_at, 'distance_m', r.distance_m,
                                                          'moving_seconds', r.moving_seconds) order by r.started_at), '[]'::jsonb)
               from public.runs r where r.user_id = v_uid and r.event_id = p_event));
end $$;
revoke execute on function public.my_community_share_options(uuid) from public, anon;
grant execute on function public.my_community_share_options(uuid) to authenticated;

-- One review queue (6.1) now lists community times as well. Numbers only, never routes.
drop function public.admin_speed_review_queue();
create function public.admin_speed_review_queue() returns table (
  kind text, id uuid, user_id uuid, display_name text, started_at timestamptz, distance_m integer,
  moving_seconds integer, avg_pace_sec_per_km integer, splits jsonb, race_name text, created_at timestamptz, source text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select q.* from (
      select 'run'::text, r.id, r.user_id, p.display_name, r.started_at, r.distance_m, r.moving_seconds, r.avg_pace_sec_per_km,
             r.splits, e.name, r.created_at, 'tracked'::text
        from public.runs r
        join public.profiles p on p.id = r.user_id
        left join public.events e on e.id = r.event_id
       where r.speed_status = 'review'
      union all
      select 'time'::text, t.id, t.user_id, p.display_name, e.starts_at, (t.distance_km * 1000)::int, t.time_seconds,
             round(t.time_seconds / t.distance_km)::int, t.splits, e.name, t.created_at, t.source
        from public.community_times t
        join public.profiles p on p.id = t.user_id
        join public.events e on e.id = t.event_id
       where t.speed_status = 'review') q
     order by q.created_at;
end $$;
revoke execute on function public.admin_speed_review_queue() from public, anon;
grant execute on function public.admin_speed_review_queue() to authenticated;

create function public.review_time_speed(p_time uuid, p_approve boolean, p_note text) returns void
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
  update public.community_times
     set speed_status = case when p_approve then 'approved' else 'excluded' end,
         speed_reviewed_at = now(), speed_reviewed_by = auth.uid(), speed_review_note = v_note
   where id = p_time and speed_status = 'review';
  if not found then
    raise exception 'This time is not waiting for review' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.review_time_speed(uuid, boolean, text) from public, anon;
grant execute on function public.review_time_speed(uuid, boolean, text) to authenticated;

create or replace function public.admin_speed_review_count() returns integer
language sql stable security definer set search_path = '' as $$
  select case when public.is_admin()
              then (select count(*)::int from public.runs where speed_status = 'review')
                 + (select count(*)::int from public.community_times where speed_status = 'review')
              else 0 end
$$;

-- Verifying a runner also counts their community times waiting for review (6.1 did this for runs).
create or replace function public.set_verified_runner(p_user uuid, p_verified boolean, p_note text) returns void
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
    update public.community_times set speed_status = 'approved', speed_reviewed_at = now(), speed_reviewed_by = auth.uid(),
                                      speed_review_note = 'Verified runner'
     where user_id = p_user and speed_status = 'review';
  else
    delete from public.verified_runners where user_id = p_user;
  end if;
end $$;
