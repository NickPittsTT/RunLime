-- Owner rule (message 2026-12-13-06, confirmed in chat 13 Dec): "Nothing counts outside of official races and the km you
-- clock with the race you're going to." Leaderboards (people), club and workplace-team boards and badges count only
-- race activity:
--   * a tracked run linked to a race the runner checked in to (runs.check_in_id), passing the speed checks; or
--   * an official result for that race, matched by the runner ("This is me");
--   * each race once per person, preferring the official result.
-- Free runs and walks are still saved and still feed personal stats, PBs, shoes, calories and the voice coach.
-- Race Regular stays "race check-ins" (unchanged by the owner).

-- Distance of an official result: from its label ("10K", "5 km", "Half marathon", "3 miles"), else the race's only distance.
create function public.official_distance_km(p_label text, p_event uuid) returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare
  v text := lower(btrim(coalesce(p_label, '')));
  m text[];
begin
  if v ~ 'half' then return 21.1; end if;
  if v ~ 'marathon' then return 42.2; end if;
  m := regexp_match(v, '([0-9]+(?:\.[0-9]+)?)\s*(km|k|mi|mile|miles)\b');
  if m is not null then
    return round(case when m[2] in ('mi', 'mile', 'miles') then m[1]::numeric * 1.609 else m[1]::numeric end, 2);
  end if;
  if (select count(*) from public.event_distances where event_id = p_event) = 1 then
    return (select distance_km from public.event_distances where event_id = p_event);
  end if;
  return null;
end $$;
revoke execute on function public.official_distance_km(text, uuid) from public, anon, authenticated;

-- One row per person per race that counts. km is null for an official result whose distance can't be told
-- (the race still counts; it adds no km).
create function public.race_activity(p_user uuid default null)
returns table (user_id uuid, event_id uuid, at timestamptz, km numeric, source text)
language sql stable security definer set search_path = '' as $$
  select distinct on (x.user_id, x.event_id) x.user_id, x.event_id, x.at, x.km, x.source
  from (
    select o.claimed_by as user_id, o.event_id, e.starts_at as at,
           public.official_distance_km(o.distance_label, o.event_id) as km, 'official'::text as source
    from public.official_results o join public.events e on e.id = o.event_id
    where o.claimed_by is not null and (p_user is null or o.claimed_by = p_user)
    union all
    select r.user_id, r.event_id, r.started_at, round(r.distance_m / 1000.0, 2), 'run'
    from public.runs r join public.check_ins c on c.id = r.check_in_id and c.user_id = r.user_id and c.event_id = r.event_id
    where r.event_id is not null and r.speed_status in ('counted', 'approved') and (p_user is null or r.user_id = p_user)
  ) x
  order by x.user_id, x.event_id, (x.source = 'official') desc, x.km desc nulls last
$$;
revoke execute on function public.race_activity(uuid) from public, anon, authenticated;

-- People boards.
create or replace function public.activity_leaderboard(p_metric text, p_period text, p_scope text default 'everyone')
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
  act as (select a.user_id, a.km from public.race_activity() a where a.at >= v_from),
  totals as (
    select pe.id, pe.name,
           case when p_metric = 'km' then round(coalesce((select sum(a.km) from act a where a.user_id = pe.id), 0), 1)
                else (select count(*) from act a where a.user_id = pe.id)::numeric end as value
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

-- Club and workplace-team boards.
create or replace function public.club_leaderboard(p_metric text, p_period text, p_basis text default 'total', p_kind text default 'club')
returns table (rank integer, club_id uuid, club_name text, value numeric, members integer, is_mine boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_from timestamptz;
  v_min int := public.setting_int('clubs.leaderboard_min_members', 5);
  v_top int := public.setting_int('leaderboards.top_n', 20);
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_metric not in ('km', 'races', 'turnout') or p_basis not in ('total', 'per_member') or p_kind not in ('club', 'team') then
    raise exception 'Unknown leaderboard' using errcode = '22023';
  end if;
  v_from := public.leaderboard_period_start(p_period);
  return query
  with counting as (
    select m.club_id, m.user_id
    from public.club_members m
    join public.clubs c on c.id = m.club_id and c.archived_at is null and c.kind = p_kind
    join public.profiles p on p.id = m.user_id and p.leaderboard_opt_in
    where m.status = 'approved' and (m.is_primary or p_kind = 'team')
  ),
  sized as (
    select k.club_id, count(*)::int as members from counting k group by k.club_id having count(*) >= v_min
  ),
  act as (
    select k.club_id, a.user_id, a.event_id, a.km
    from counting k join public.race_activity() a on a.user_id = k.user_id and a.at >= v_from
  ),
  km as (select a.club_id, coalesce(sum(a.km), 0) as v from act a group by a.club_id),
  att as (select a.club_id, a.event_id, count(distinct a.user_id) as n from act a group by a.club_id, a.event_id),
  races as (
    select t.club_id, sum(t.n)::numeric as attended, avg(t.n)::numeric as turnout from att t group by t.club_id
  ),
  vals as (
    select s.club_id, s.members,
           case p_metric
             when 'km' then coalesce(km.v, 0)
             when 'races' then coalesce(rc.attended, 0)
             else coalesce(rc.turnout, 0) end as raw
    from sized s left join km on km.club_id = s.club_id left join races rc on rc.club_id = s.club_id
  ),
  scored as (
    select v.club_id, v.members,
           round(case when p_basis = 'per_member' and p_metric <> 'turnout' then v.raw / v.members else v.raw end, 1) as value
    from vals v
  ),
  ranked as (
    select (rank() over (order by s.value desc))::int as rank, s.club_id, s.members, s.value from scored s where s.value > 0
  )
  select x.rank, x.club_id, c.name, x.value, x.members,
         exists (select 1 from public.club_members m where m.club_id = x.club_id and m.user_id = v_uid and m.status = 'approved')
  from ranked x join public.clubs c on c.id = x.club_id
  where x.rank <= v_top
     or exists (select 1 from public.club_members m where m.club_id = x.club_id and m.user_id = v_uid and m.status = 'approved' and (m.is_primary or p_kind = 'team'))
  order by x.rank, c.name;
end $$;

-- Team page: per month and per race, race activity only. "runs" = race-linked runs; "races" = races that count.
create or replace function public.team_summary(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_min int := public.setting_int('clubs.leaderboard_min_members', 5);
  v_members int;
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from public.clubs where id = p_team and kind = 'team' and archived_at is null) then
    raise exception 'Team not found' using errcode = 'P0002';
  end if;
  select count(*) into v_members
    from public.club_members m join public.profiles p on p.id = m.user_id and p.leaderboard_opt_in
   where m.club_id = p_team and m.status = 'approved';
  if v_members < v_min then
    return jsonb_build_object('members', v_members, 'min_members', v_min, 'months', null, 'races', null);
  end if;
  return (
    with act as (
      select a.* from public.race_activity() a
      join public.club_members m on m.user_id = a.user_id and m.club_id = p_team and m.status = 'approved'
      join public.profiles p on p.id = a.user_id and p.leaderboard_opt_in
    )
    select jsonb_build_object(
      'members', v_members, 'min_members', v_min,
      'months', (
        select coalesce(jsonb_agg(jsonb_build_object('month', to_char(g.mo, 'YYYY-MM'),
                 'km', round(coalesce((select sum(a.km) from act a where a.at >= (g.mo at time zone 'America/Port_of_Spain') and a.at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain')), 0), 1),
                 'runs', (select count(*) from act a where a.source = 'run' and a.at >= (g.mo at time zone 'America/Port_of_Spain') and a.at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain'))::int,
                 'races', (select count(*) from act a where a.at >= (g.mo at time zone 'America/Port_of_Spain') and a.at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain'))::int)
               order by g.mo desc), '[]'::jsonb)
        from generate_series(date_trunc('month', now() at time zone 'America/Port_of_Spain') - interval '5 months',
                             date_trunc('month', now() at time zone 'America/Port_of_Spain'), interval '1 month') g(mo)),
      'races', (
        select coalesce(jsonb_agg(jsonb_build_object('event_id', e.id, 'name', e.name, 'starts_at', e.starts_at, 'timezone', e.timezone, 'members', x.n) order by e.starts_at desc), '[]'::jsonb)
        from (select a.event_id, count(distinct a.user_id)::int as n from act a where a.at >= now() - interval '6 months' group by a.event_id) x
        join public.events e on e.id = x.event_id
        limit 20))
  );
end $$;

-- Badges, re-based (owner to confirm the proposal in 2026-12-13-06): First Stride = first race activity;
-- Road Regular = 5 races with race activity; Century Club = 100 km of race activity; Long Run 21K = one race activity of
-- 21.1 km or more; Race Regular = race check-ins (unchanged).
update public.app_settings set value = '5', description = 'Badge Road Regular: number of races with a race-linked run or official result.'
 where key = 'badges.road_regular_runs';
update public.app_settings set description = 'Badge Century Club: km of race-linked runs and official results in total.' where key = 'badges.century_km';
update public.app_settings set description = 'Badge Long Run 21K: one race-linked run or official result of at least this many km.' where key = 'badges.long_run_km';

create or replace function public.refresh_badges(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_races int;
  v_km numeric;
  v_long boolean;
  v_checkins int;
  v_earned text[];
  -- The caller's audit reason (e.g. "race postponed"), restored at the end so badge changes don't overwrite it.
  v_reason text := current_setting('runlime.audit_reason', true);
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return;
  end if;
  select count(*), coalesce(sum(a.km), 0),
         coalesce(bool_or(a.km >= public.setting_num('badges.long_run_km', 21.1)), false)
    into v_races, v_km, v_long
    from public.race_activity(p_user) a;
  select count(*) into v_checkins from public.check_ins where user_id = p_user;
  v_earned := array_remove(array[
    case when v_races >= 1 then 'first_stride' end,
    case when v_races >= public.setting_int('badges.road_regular_runs', 5) then 'road_regular' end,
    case when v_km >= public.setting_num('badges.century_km', 100) then 'century_club' end,
    case when v_checkins >= public.setting_int('badges.race_regular_checkins', 10) then 'race_regular' end,
    case when v_long then 'long_run_21k' end], null);
  if exists (select 1 from public.user_badges where user_id = p_user and badge <> all (v_earned)) then
    perform set_config('runlime.audit_reason', 'badge revoked: no longer earned (badges count race activity only; run excluded, deleted or check-in voided)', true);
    delete from public.user_badges where user_id = p_user and badge <> all (v_earned);
  end if;
  if exists (select 1 from unnest(v_earned) e where not exists (select 1 from public.user_badges where user_id = p_user and badge = e)) then
    perform set_config('runlime.audit_reason', 'badge awarded', true);
    insert into public.user_badges (user_id, badge) select p_user, e from unnest(v_earned) e on conflict do nothing;
  end if;
  perform set_config('runlime.audit_reason', coalesce(v_reason, ''), true);
end $$;

-- Linking a run to a race changes what counts too.
drop trigger badges_runs on public.runs;
create trigger badges_runs after insert or delete or update of speed_status, distance_m, user_id, event_id, check_in_id on public.runs
  for each row execute function public.badges_after_run_change();

-- Claiming or unclaiming an official result.
create function public.badges_after_result_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.claimed_by is not null then perform public.refresh_badges(old.claimed_by); end if;
  if tg_op in ('INSERT', 'UPDATE') and new.claimed_by is not null and new.claimed_by is distinct from old.claimed_by then
    perform public.refresh_badges(new.claimed_by);
  end if;
  return null;
end $$;
revoke execute on function public.badges_after_result_change() from public, anon, authenticated;
create trigger badges_official_results after insert or delete or update of claimed_by, distance_label on public.official_results
  for each row execute function public.badges_after_result_change();

create or replace function public.user_badges_for(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me boolean := p_user = auth.uid();
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not v_me and (not public.can_see_details(p_user) or (select badges_hidden from public.profiles where id = p_user)) then
    return jsonb_build_object('visible', false, 'badges', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'visible', true,
    'hidden', case when v_me then (select badges_hidden from public.profiles where id = p_user) end,
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('badge', b.badge, 'awarded_at', b.awarded_at) order by b.awarded_at), '[]'::jsonb)
                 from public.user_badges b where b.user_id = p_user),
    -- counted_runs / counted_km now mean race activity (keys kept for the app).
    'progress', case when v_me then jsonb_build_object(
        'counted_runs', (select count(*) from public.race_activity(p_user)),
        'counted_km', (select round(coalesce(sum(km), 0), 1) from public.race_activity(p_user)),
        'check_ins', (select count(*) from public.check_ins where user_id = p_user),
        'admin_confirmed_check_ins', (select count(*) from public.check_ins where user_id = p_user and status = 'manual'),
        'road_regular_runs', public.setting_int('badges.road_regular_runs', 5),
        'century_km', public.setting_num('badges.century_km', 100),
        'race_regular_checkins', public.setting_int('badges.race_regular_checkins', 10),
        'long_run_km', public.setting_num('badges.long_run_km', 21.1)) end);
end $$;

-- Re-check everyone's badges under the new rule (revocations are audit-logged with the reason above).
do $$ declare r record; begin
  for r in select distinct user_id from public.runs union select distinct user_id from public.check_ins
           union select distinct claimed_by from public.official_results where claimed_by is not null loop
    perform public.refresh_badges(r.user_id);
  end loop;
end $$;
