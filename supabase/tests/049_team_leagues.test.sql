-- Owner message 2026-12-12-04, slice 6.22: workplace / team leagues on the club boards.
begin;
\ir _helpers.psql
select plan(10);

update public.profiles set leaderboard_opt_in = false; -- local e2e leftovers (rolled back)
update public.app_settings set value = '3' where key = 'clubs.leaderboard_min_members';

insert into public.clubs (name, kind) values ('Bank Team 49', 'team'), ('Tiny Team 49', 'team');
insert into public.clubs (name) values ('Harriers 49');
select id as team from public.clubs where name = 'Bank Team 49' \gset
select id as tiny from public.clubs where name = 'Tiny Team 49' \gset
select id as club from public.clubs where name = 'Harriers 49' \gset

create temp table m49 (n int, uid uuid);
insert into m49 select n, tests.create_user('m49_' || n || '@runlime.test') from generate_series(1, 5) n;
-- Team: 4 approved members, none of them primary (a team never is). Members 1-3 also have Harriers as primary club.
insert into public.club_members (club_id, user_id, status, approved_at) select :'team', uid, 'approved', now() from m49 where n <= 4;
insert into public.club_members (club_id, user_id, status, is_primary, approved_at) select :'club', uid, 'approved', true, now() from m49 where n <= 3;
insert into public.club_members (club_id, user_id, status, approved_at) select :'tiny', uid, 'approved', now() from m49 where n = 5;
update public.profiles set leaderboard_opt_in = true where id in (select uid from m49);

select greatest(now() - interval '40 minutes', public.leaderboard_period_start('week'), public.leaderboard_period_start('month')) as t0 \gset
insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits)
  select gen_random_uuid(), uid, :'t0'::timestamptz, :'t0'::timestamptz + interval '30 minutes', 5000, 1500, 1500, '[300,300,300,300,300]'::jsonb from m49;
-- Owner rule 2026-12-13-06: only race activity counts. Everyone ran Team 5K; member 1 also has a free 8 km run (not counted).
\set ev '{"name":"Team 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Team Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.create_user('admin49@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
select tests.link_runs_to_race(uid, :'race') from m49;
insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits)
  select gen_random_uuid(), uid, :'t0'::timestamptz + interval '1 minute', :'t0'::timestamptz + interval '41 minutes', 8000, 2400, 2400, '[300,300,300,300,300,300,300,300]'::jsonb from m49 where n = 1;

select (select uid from m49 where n = 1) as m1 \gset
select tests.authenticate_as(:'m1');
select is((select value from public.club_leaderboard('km', 'month', 'total', 'team') where club_id = :'team'), 20.0, 'team board: every approved opted-in member counts (4 × 5 km), not only primary clubs');
select is((select count(*)::int from public.club_leaderboard('km', 'month', 'total', 'team') where club_id = :'club'), 0, 'clubs are not on the team board');
select is((select count(*)::int from public.club_leaderboard('km', 'month', 'total', 'club') where club_id = :'team'), 0, 'teams are not on the club board');
select is((select value from public.club_leaderboard('km', 'month') where club_id = :'club'), 15.0, 'the club board is unchanged (primary club only)');
select is((select count(*)::int from public.club_leaderboard('km', 'month', 'total', 'team') where club_id = :'tiny'), 0, 'a team below the minimum size is not listed');
select throws_ok(format($$select public.set_primary_club(%L)$$, :'team'), '22023', null, 'a team cannot be a primary club');
select is(public.club_page(:'team') ->> 'kind', 'team', 'the club page says it is a team');
select is((public.team_summary(:'team') -> 'months' -> 0 ->> 'km')::numeric, 20.0, 'team page: this month''s km (race runs only; the free run is left out)');
select is(public.team_summary(:'tiny') -> 'months', 'null'::jsonb, 'small team: totals stay hidden');
select throws_ok(format($$select public.team_summary(%L)$$, :'club'), 'P0002', null, 'team totals are only for teams');

select * from finish();
rollback;
