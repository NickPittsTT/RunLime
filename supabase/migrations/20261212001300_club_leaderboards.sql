-- Slice 6.4: club leaderboards (CLAUDE.md guardrail; PLAN D9).
-- Members who count: approved members whose PRIMARY club it is and who opted in to leaderboards (6.3). Other
-- memberships still show and count in race turnout, never here. Clubs with fewer counting members than
-- clubs.leaderboard_min_members (default 5, D9) are left off, so a small club can't reveal one person's numbers.
-- Same data rules as the activity leaderboards: km from tracked runs that pass the speed checks; races from GPS
-- check-ins; same periods and time zone. Totals or per member; "average members per race" = for each race at least one
-- counting member checked in to in the period, how many did, averaged. Read only through the RPC; no prizes.
insert into public.app_settings (key, value, is_public, description) values
  ('clubs.leaderboard_min_members', '5', true, 'Club leaderboards: clubs with fewer opted-in members (primary club) than this are not listed.')
on conflict (key) do nothing;

create function public.club_leaderboard(p_metric text, p_period text, p_basis text default 'total')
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
  if p_metric not in ('km', 'races', 'turnout') or p_basis not in ('total', 'per_member') then
    raise exception 'Unknown leaderboard' using errcode = '22023';
  end if;
  v_from := public.leaderboard_period_start(p_period);
  return query
  with counting as (
    select m.club_id, m.user_id
    from public.club_members m
    join public.clubs c on c.id = m.club_id and c.archived_at is null
    join public.profiles p on p.id = m.user_id and p.leaderboard_opt_in
    where m.status = 'approved' and m.is_primary
  ),
  sized as (
    select k.club_id, count(*)::int as members from counting k group by k.club_id having count(*) >= v_min
  ),
  km as (
    select k.club_id, coalesce(sum(r.distance_m), 0) / 1000.0 as v
    from counting k left join public.runs r
      on r.user_id = k.user_id and r.started_at >= v_from and r.speed_status in ('counted', 'approved')
    group by k.club_id
  ),
  att as (
    select k.club_id, ci.event_id, count(distinct k.user_id) as n
    from counting k join public.check_ins ci
      on ci.user_id = k.user_id and ci.checked_in_at >= v_from and ci.status in ('gps', 'approved_after_correction')
    group by k.club_id, ci.event_id
  ),
  races as (
    select a.club_id, sum(a.n)::numeric as attended, avg(a.n)::numeric as turnout from att a group by a.club_id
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
     or exists (select 1 from public.club_members m where m.club_id = x.club_id and m.user_id = v_uid and m.status = 'approved' and m.is_primary)
  order by x.rank, c.name;
end $$;
revoke execute on function public.club_leaderboard(text, text, text) from public, anon;
grant execute on function public.club_leaderboard(text, text, text) to authenticated;
