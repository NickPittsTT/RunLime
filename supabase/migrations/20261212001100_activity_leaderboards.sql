-- Slice 6.3: activity leaderboards (CLAUDE.md guardrail; PLAN D6, D7).
-- - Km: tracked runs that passed the speed checks (counted, or approved after review). Typed-in times never count.
-- - Races: GPS check-ins ('gps', or 'approved_after_correction' = GPS re-tested after a radius fix). Admin-entered
--   ('manual') check-ins are left out: the guardrail says races from GPS check-ins. Voided check-ins no longer exist.
-- - Weekly (Monday to Sunday) / Monthly / Year in leaderboards.timezone (Port of Spain, D6).
-- - Everyone / People I follow (me + accepted follows). Blocked people never appear to each other.
-- - Top N (setting) + own rank. Opt-in (D7): only opted-in runners appear; anyone signed in can look.
-- - Read only through the RPC; no prizes or rewards of value.
insert into public.app_settings (key, value, is_public, description) values
  ('leaderboards.top_n', '20', true, 'Activity leaderboards: how many places are listed (your own rank is always shown if you opted in).'),
  ('leaderboards.timezone', '"America/Port_of_Spain"', true, 'Activity leaderboards: weeks (Monday to Sunday), months and years start at midnight in this time zone.')
on conflict (key) do nothing;

alter table public.profiles
  add column leaderboard_opt_in boolean not null default false,
  add column leaderboard_opt_changed_at timestamptz,
  add column leaderboard_prompted_at timestamptz;

-- Opt in or out (Settings, or the one-time prompt after the first saved run).
create function public.set_leaderboard_opt_in(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  update public.profiles
     set leaderboard_opt_in = coalesce(p_on, false), leaderboard_opt_changed_at = now(),
         leaderboard_prompted_at = coalesce(leaderboard_prompted_at, now())
   where id = auth.uid();
end $$;
revoke execute on function public.set_leaderboard_opt_in(boolean) from public, anon;
grant execute on function public.set_leaderboard_opt_in(boolean) to authenticated;

-- "Not now" on the one-time prompt: don't ask again (the choice stays in Settings).
create function public.dismiss_leaderboard_prompt() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  update public.profiles set leaderboard_prompted_at = coalesce(leaderboard_prompted_at, now()) where id = auth.uid();
end $$;
revoke execute on function public.dismiss_leaderboard_prompt() from public, anon;
grant execute on function public.dismiss_leaderboard_prompt() to authenticated;

-- Start of the current period in the leaderboard time zone (as a timestamptz).
create function public.leaderboard_period_start(p_period text) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare v_tz text := coalesce((select value #>> '{}' from public.app_settings where key = 'leaderboards.timezone'), 'America/Port_of_Spain');
begin
  if p_period not in ('week', 'month', 'year') then
    raise exception 'Unknown period' using errcode = '22023';
  end if;
  -- date_trunc('week') starts on Monday (ISO).
  return date_trunc(p_period, now() at time zone v_tz) at time zone v_tz;
end $$;
revoke execute on function public.leaderboard_period_start(text) from public, anon, authenticated;

create function public.activity_leaderboard(p_metric text, p_period text, p_scope text default 'everyone')
returns table (rank integer, user_id uuid, name text, value numeric, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_from timestamptz;
  v_top int := public.setting_int('leaderboards.top_n', 20);
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_metric not in ('km', 'races') or p_scope not in ('everyone', 'following') then
    raise exception 'Unknown leaderboard' using errcode = '22023';
  end if;
  v_from := public.leaderboard_period_start(p_period);
  return query
  with people as (
    select p.id, coalesce(p.nickname, p.display_name) as name
    from public.profiles p
    where p.leaderboard_opt_in
      and (p.id = v_uid or not public.is_blocked_between(v_uid, p.id))
      and (p_scope = 'everyone' or p.id = v_uid
           or exists (select 1 from public.follows f where f.follower_id = v_uid and f.followee_id = p.id and f.status = 'accepted'))
  ),
  totals as (
    select pe.id, pe.name,
           case when p_metric = 'km' then
             round(coalesce((select sum(r.distance_m) from public.runs r
                              where r.user_id = pe.id and r.started_at >= v_from and r.speed_status in ('counted', 'approved')), 0) / 1000.0, 1)
           else
             (select count(distinct c.event_id) from public.check_ins c
               where c.user_id = pe.id and c.checked_in_at >= v_from and c.status in ('gps', 'approved_after_correction'))::numeric
           end as value
    from people pe
  ),
  ranked as (
    select (rank() over (order by t.value desc))::int as rank, t.id, t.name, t.value
    from totals t where t.value > 0
  )
  select x.rank, x.id, x.name, x.value, x.id = v_uid
  from ranked x
  where x.rank <= v_top or x.id = v_uid
  order by x.rank, x.name;
end $$;
revoke execute on function public.activity_leaderboard(text, text, text) from public, anon;
grant execute on function public.activity_leaderboard(text, text, text) to authenticated;

-- What the app needs to decide whether to show the one-time prompt and the Settings switch.
create function public.my_leaderboard_choice() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('opted_in', p.leaderboard_opt_in, 'prompted', p.leaderboard_prompted_at is not null,
                            'changed_at', p.leaderboard_opt_changed_at)
  from public.profiles p where p.id = auth.uid()
$$;
revoke execute on function public.my_leaderboard_choice() from public, anon;
grant execute on function public.my_leaderboard_choice() to authenticated;
