-- Owner message 2026-12-12-04, slice 6.22: workplace / team leagues, built on the club boards (6.4).
-- A club has a kind: 'club' (as before) or 'team' (workplace / team, admin-created for the pilot). Teams have their own
-- board (Clubs | Workplace teams); every approved member who opted in to leaderboards counts (not only primary club),
-- teams can never be a primary club, and the same minimum size keeps small teams off. Team page: totals per month and
-- per race. Counts only; no prizes or rewards of value.
alter table public.clubs add column kind text not null default 'club' check (kind in ('club', 'team'));
grant insert (kind), update (kind) on public.clubs to authenticated;

create or replace function public.set_primary_club(p_club uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_club is not null and not exists (select 1 from public.club_members where club_id = p_club and user_id = auth.uid() and status = 'approved') then
    raise exception 'Choose a club you are an approved member of' using errcode = '22023';
  end if;
  if p_club is not null and exists (select 1 from public.clubs where id = p_club and kind = 'team') then
    raise exception 'A workplace team can''t be your primary club' using errcode = '22023';
  end if;
  update public.club_members set is_primary = false where user_id = auth.uid() and is_primary;
  if p_club is not null then
    update public.club_members set is_primary = true where club_id = p_club and user_id = auth.uid();
  end if;
end;
$$;

drop function public.club_leaderboard(text, text, text);
create function public.club_leaderboard(p_metric text, p_period text, p_basis text default 'total', p_kind text default 'club')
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
    -- Clubs: primary club only. Workplace teams (6.22): every approved, opted-in member (a team is never a primary club).
    where m.status = 'approved' and (m.is_primary or p_kind = 'team')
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
     or exists (select 1 from public.club_members m where m.club_id = x.club_id and m.user_id = v_uid and m.status = 'approved' and (m.is_primary or p_kind = 'team'))
  order by x.rank, c.name;
end $$;
revoke execute on function public.club_leaderboard(text, text, text, text) from public, anon;
grant execute on function public.club_leaderboard(text, text, text, text) to authenticated;

create or replace function public.club_page(p_club uuid) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare v_c public.clubs; v_lead boolean;
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select * into v_c from public.clubs where id = p_club and archived_at is null;
  if not found then
    raise exception 'Club not found' using errcode = 'P0002';
  end if;
  v_lead := public.is_club_leader(p_club) or public.is_admin();
  return jsonb_build_object(
    'id', v_c.id, 'name', v_c.name, 'description', v_c.description, 'kind', v_c.kind,
    'area', (select name from public.regions where id = v_c.region_id),
    'members', (select count(*) from public.club_members where club_id = p_club and status = 'approved'),
    'leaders', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar_path', p.avatar_path) order by p.display_name), '[]'::jsonb)
                  from public.club_members m join public.profiles p on p.id = m.user_id
                 where m.club_id = p_club and m.role = 'leader' and m.status = 'approved'),
    'me', (select jsonb_build_object('status', status, 'role', role, 'is_primary', is_primary) from public.club_members where club_id = p_club and user_id = auth.uid()),
    'is_leader', v_lead,
    'requests', case when v_lead then (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'nickname', p.nickname, 'avatar_path', p.avatar_path) order by m.requested_at), '[]'::jsonb)
                                         from public.club_members m join public.profiles p on p.id = m.user_id where m.club_id = p_club and m.status = 'pending') end,
    'member_list', case when v_lead then (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'nickname', p.nickname, 'avatar_path', p.avatar_path, 'role', m.role) order by m.role desc, p.display_name), '[]'::jsonb)
                                            from public.club_members m join public.profiles p on p.id = m.user_id where m.club_id = p_club and m.status = 'approved') end
  );
end;
$$;

-- Team page: totals per month (last 6 months) and per race (check-ins), from approved members who opted in.
-- Null (nothing shown) while the team has fewer counting members than clubs.leaderboard_min_members.
create function public.team_summary(p_team uuid) returns jsonb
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
  return jsonb_build_object(
    'members', v_members, 'min_members', v_min,
    'months', (
      select coalesce(jsonb_agg(jsonb_build_object('month', to_char(mo, 'YYYY-MM'), 'km', km, 'runs', runs, 'races', races) order by mo desc), '[]'::jsonb)
      from (
        select g.mo,
               round(coalesce((select sum(r.distance_m) from public.runs r join public.club_members m on m.user_id = r.user_id and m.club_id = p_team and m.status = 'approved'
                                 join public.profiles p on p.id = r.user_id and p.leaderboard_opt_in
                                where r.speed_status in ('counted', 'approved')
                                  and r.started_at >= (g.mo at time zone 'America/Port_of_Spain') and r.started_at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain')), 0) / 1000.0, 1) as km,
               (select count(*) from public.runs r join public.club_members m on m.user_id = r.user_id and m.club_id = p_team and m.status = 'approved'
                  join public.profiles p on p.id = r.user_id and p.leaderboard_opt_in
                 where r.speed_status in ('counted', 'approved')
                   and r.started_at >= (g.mo at time zone 'America/Port_of_Spain') and r.started_at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain'))::int as runs,
               (select count(*) from public.check_ins ci join public.club_members m on m.user_id = ci.user_id and m.club_id = p_team and m.status = 'approved'
                  join public.profiles p on p.id = ci.user_id and p.leaderboard_opt_in
                 where ci.status in ('gps', 'approved_after_correction')
                   and ci.checked_in_at >= (g.mo at time zone 'America/Port_of_Spain') and ci.checked_in_at < ((g.mo + interval '1 month') at time zone 'America/Port_of_Spain'))::int as races
        from generate_series(date_trunc('month', now() at time zone 'America/Port_of_Spain') - interval '5 months',
                             date_trunc('month', now() at time zone 'America/Port_of_Spain'), interval '1 month') g(mo)
      ) t),
    'races', (
      select coalesce(jsonb_agg(jsonb_build_object('event_id', e.id, 'name', e.name, 'starts_at', e.starts_at, 'timezone', e.timezone, 'members', n) order by e.starts_at desc), '[]'::jsonb)
      from (
        select ci.event_id, count(distinct ci.user_id)::int as n
          from public.check_ins ci join public.club_members m on m.user_id = ci.user_id and m.club_id = p_team and m.status = 'approved'
          join public.profiles p on p.id = ci.user_id and p.leaderboard_opt_in
         where ci.status in ('gps', 'approved_after_correction') and ci.checked_in_at >= now() - interval '6 months'
         group by ci.event_id) x
      join public.events e on e.id = x.event_id
      limit 20)
  );
end $$;
revoke execute on function public.team_summary(uuid) from public, anon;
grant execute on function public.team_summary(uuid) to authenticated;
