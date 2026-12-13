-- Slice 6.4: club leaderboards. Primary-club, approved, opted-in members only; hidden below the minimum size.
-- Owner rule 2026-12-13-06: race activity only (runs linked to a race the member checked in to; official results).
begin;
\ir _helpers.psql
select plan(12);

update public.profiles set leaderboard_opt_in = false; -- local e2e leftovers (rolled back)
update public.app_settings set value = '3' where key = 'clubs.leaderboard_min_members';

insert into public.clubs (name) values ('Big Club 40'), ('Small Club 40');
select id as big from public.clubs where name = 'Big Club 40' \gset
select id as small from public.clubs where name = 'Small Club 40' \gset

-- Big Club: 4 counting members (approved, primary, opted in) + 1 pending + 1 approved but not primary + 1 not opted in.
create temp table m40 (n int, uid uuid);
insert into m40 select n, tests.create_user('m40_' || n || '@runlime.test') from generate_series(1, 9) n;
insert into public.club_members (club_id, user_id, status, is_primary, approved_at)
  select :'big', uid, 'approved', true, now() from m40 where n between 1 and 4;
insert into public.club_members (club_id, user_id, status) select :'big', uid, 'pending' from m40 where n = 5;
insert into public.club_members (club_id, user_id, status, is_primary, approved_at) select :'small', uid, 'approved', true, now() from m40 where n = 6;
insert into public.club_members (club_id, user_id, status, is_primary, approved_at) select :'big', uid, 'approved', false, now() from m40 where n = 6;
insert into public.club_members (club_id, user_id, status, is_primary, approved_at) select :'big', uid, 'approved', true, now() from m40 where n = 7;
-- Small Club: 2 counting members (below the minimum of 3).
insert into public.club_members (club_id, user_id, status, is_primary, approved_at) select :'small', uid, 'approved', true, now() from m40 where n = 8;
update public.profiles set leaderboard_opt_in = true where id in (select uid from m40 where n <> 7);

-- Runs: every member runs 5 km (counted) in the current periods; member 1 also has a rejected 9 km run.
select greatest(now() - interval '40 minutes', public.leaderboard_period_start('week'), public.leaderboard_period_start('month'),
                public.leaderboard_period_start('year')) as t0 \gset
insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits)
  select gen_random_uuid(), uid, :'t0'::timestamptz, :'t0'::timestamptz + interval '30 minutes', 5000, 1500, 1500, '[300,300,300,300,300]'::jsonb from m40;
insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits)
  select gen_random_uuid(), uid, :'t0'::timestamptz, :'t0'::timestamptz + interval '20 minutes', 9000, 1200, 1200, '[133,133,133,133,133,133,133,133,133]'::jsonb from m40 where n = 1;
-- Check-ins: race A by members 1, 2, 3 (GPS); race B by member 1 (GPS) and member 2 (admin-entered: not counted).
\set ev '{"name":"Club 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Club Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.create_user('admin40@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as ra \gset
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as rb \gset
select tests.clear_authentication();
-- Race A: members 1, 2, 3 ran it (their 5 km runs, and member 1's rejected run, are linked). Member 4's run is a free run.
select tests.link_runs_to_race(uid, :'ra') from m40 where n in (1, 2, 3);
-- Race B: member 1 ran 4 km there; member 2 has only an admin-added check-in (no run: not counted).
insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits)
  select gen_random_uuid(), uid, :'t0'::timestamptz + interval '1 minute', :'t0'::timestamptz + interval '25 minutes', 4000, 1200, 1200, '[300,300,300,300]'::jsonb from m40 where n = 1;
select tests.link_runs_to_race(uid, :'rb', :'t0'::timestamptz + interval '1 minute') from m40 where n = 1;
insert into public.check_ins (user_id, event_id, status) select uid, :'rb', 'manual' from m40 where n = 2;

select (select uid from m40 where n = 1) as m1 \gset
select (select uid from m40 where n = 9) as outsider \gset

select tests.authenticate_anon();
select throws_ok($$select * from public.club_leaderboard('km', 'week')$$, '42501', null, 'signed-out people can''t read it');

select tests.authenticate_as(:'m1');
select is((select count(*)::int from public.club_leaderboard('km', 'week') where club_name = 'Small Club 40'), 0, 'a club below the minimum size is not listed');
select is((select members from public.club_leaderboard('km', 'week') where club_name = 'Big Club 40'), 4, 'only approved, primary-club, opted-in members count (pending, secondary and opted-out left out)');
select is((select value from public.club_leaderboard('km', 'week') where club_name = 'Big Club 40'), 19.0, 'km total: race runs only (3 × 5 km at A + 4 km at B; the rejected run and member 4''s free run are left out)');
select is((select value from public.club_leaderboard('km', 'week', 'per_member') where club_name = 'Big Club 40'), 4.8, 'km per member');
select is((select value from public.club_leaderboard('races', 'week') where club_name = 'Big Club 40'), 4.0, 'races attended: 3 at race A + 1 at race B (the admin-added check-in with no run doesn''t count)');
select is((select value from public.club_leaderboard('races', 'month', 'per_member') where club_name = 'Big Club 40'), 1.0, 'races per member, monthly');
select is((select value from public.club_leaderboard('turnout', 'year') where club_name = 'Big Club 40'), 2.0, 'average members per race: (3 + 1) / 2');
select is((select is_mine from public.club_leaderboard('km', 'week') where club_name = 'Big Club 40'), true, 'your club is marked');
select throws_ok($$select * from public.club_leaderboard('pace', 'week')$$, '22023', null, 'only km, races and turnout');

select tests.authenticate_as(:'outsider');
select is((select is_mine from public.club_leaderboard('km', 'week') where club_name = 'Big Club 40'), false, 'someone outside the club sees it, not marked as theirs');
select tests.clear_authentication();
update public.app_settings set value = '5' where key = 'clubs.leaderboard_min_members';
select tests.authenticate_as(:'m1');
select is((select count(*)::int from public.club_leaderboard('km', 'week') where club_name = 'Big Club 40'), 0, 'at the default minimum of 5, a 4-member club is hidden');

select * from finish();
rollback;
