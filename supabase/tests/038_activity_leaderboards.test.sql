-- Slice 6.3: activity leaderboards. Opt-in, everyone/following, blocks, top N. Owner rule 2026-12-13-06: only race activity
-- counts (runs linked to a race you checked in to, passing the speed checks, or your official result; each race once).
begin;
\ir _helpers.psql
select plan(25);

-- Start with nobody opted in (a local database may hold e2e leftovers; rolled back at the end).
update public.profiles set leaderboard_opt_in = false;

select tests.create_user('admin38@runlime.test') as admin \gset
select tests.create_user('ana38@runlime.test') as ana \gset
select tests.create_user('ben38@runlime.test') as ben \gset
select tests.create_user('cat38@runlime.test') as cat \gset
select tests.create_user('dan38@runlime.test') as dan \gset
insert into public.user_roles values (:'admin', 'platform_admin');
update public.profiles set nickname = 'AnaRuns' where id = :'ana';
insert into public.follows (follower_id, followee_id, status) values (:'ana', :'ben', 'accepted'), (:'ana', :'cat', 'pending');

\set ev '{"name":"Board 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Board Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('name', 'Board 10K', 'listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":10,"label":"10K"}]') as race2 \gset
select public.review_event(:'race2', 'published', null, true, true);
select tests.clear_authentication();

-- Runs (5:00 /km, counted) inside every current period, even just after a week, month or year starts.
select greatest(now() - interval '40 minutes', public.leaderboard_period_start('week'), public.leaderboard_period_start('month'),
                public.leaderboard_period_start('year')) as t0 \gset
\set r '''started_at'', :''t0''::timestamptz, ''ended_at'', :''t0''::timestamptz + interval ''35 minutes'''
select tests.authenticate_as(:'ana');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 5000, 'moving_seconds', 1500, 'elapsed_seconds', 1500, 'splits', '[300,300,300,300,300]'::jsonb));
-- A run faster than 2:35 /km never counts.
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 9000, 'moving_seconds', 1200, 'elapsed_seconds', 1200, 'splits', '[133,133,133,133,133,133,133,133,133]'::jsonb));
select tests.authenticate_as(:'ben');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 7000, 'moving_seconds', 2100, 'elapsed_seconds', 2100, 'splits', '[300,300,300,300,300,300,300]'::jsonb));
select tests.authenticate_as(:'cat');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 6000, 'moving_seconds', 1800, 'elapsed_seconds', 1800, 'splits', '[300,300,300,300,300,300]'::jsonb));
select tests.authenticate_as(:'dan');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 6500, 'moving_seconds', 1950, 'elapsed_seconds', 1950, 'splits', '[300,300,300,300,300,300]'::jsonb));
select tests.clear_authentication();
-- Race day: Ana, Cat and Dan ran Board 5K, Ben ran Board 10K (GPS check-ins). Ben also has an admin-added check-in at
-- Board 5K with no run: that never counts.
select tests.link_runs_to_race(:'ana', :'race');
select tests.link_runs_to_race(:'cat', :'race');
select tests.link_runs_to_race(:'dan', :'race');
select tests.link_runs_to_race(:'ben', :'race2');
insert into public.check_ins (user_id, event_id, status) values (:'ben', :'race', 'manual');
-- Everyday exercise: a 6 km free run for Ana (saved, never counted).
select tests.authenticate_as(:'ana');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), :r, 'distance_m', 6000, 'moving_seconds', 1800, 'elapsed_seconds', 1800, 'splits', '[300,300,300,300,300,300]'::jsonb));
select tests.clear_authentication();

select tests.authenticate_anon();
select throws_ok($$select * from public.activity_leaderboard('km', 'week')$$, '42501', null, 'signed-out people can''t read it');

select tests.authenticate_as(:'ana');
select is((select count(*)::int from public.activity_leaderboard('km', 'week')), 0, 'nobody opted in: empty board');
select public.set_leaderboard_opt_in(true);
select tests.authenticate_as(:'ben');
select public.set_leaderboard_opt_in(true);
select tests.authenticate_as(:'cat');
select public.set_leaderboard_opt_in(true);
select tests.authenticate_as(:'dan');
select is((public.my_leaderboard_choice() ->> 'prompted')::boolean, false, 'not asked yet');
select public.dismiss_leaderboard_prompt();
select is(public.my_leaderboard_choice(), '{"opted_in": false, "prompted": true, "changed_at": null}'::jsonb, '"Not now" stops the prompt and leaves Dan out');

select tests.authenticate_as(:'ana');
select is((select array_agg(name order by rank, name) from public.activity_leaderboard('km', 'week')), array['ben38', 'cat38', 'AnaRuns'], 'km: opted-in only, highest first; Dan (not opted in) never appears');
select is((select value from public.activity_leaderboard('km', 'week') where is_me), 5.0, 'only the race run counts: the 6 km free run and the run faster than 2:35 /km don''t');
select is((select count(*)::int from public.runs where user_id = :'ana' and event_id is null), 1, 'the free run is still saved');
select is((select value from public.activity_leaderboard('km', 'month') where is_me), 5.0, 'monthly');
select is((select value from public.activity_leaderboard('km', 'year') where is_me), 5.0, 'yearly');
select is((select array_agg(name order by rank) from public.activity_leaderboard('km', 'week', 'following')), array['ben38', 'AnaRuns'], 'following: accepted follows only (Cat''s request is pending)');
select is((select array_agg(name || '=' || value order by name) from public.activity_leaderboard('races', 'week')), array['AnaRuns=1', 'ben38=1', 'cat38=1'], 'races: one each; Ben''s admin-added check-in with no run doesn''t count');
-- Official results for Board 5K: Ana matched herself ("This is me"); the race still counts once, using the official result.
select tests.clear_authentication();
insert into public.official_result_sets (event_id, permission_at, row_count) values (:'race', now(), 1);
insert into public.official_results (event_id, name, distance_label, time_s, claimed_by) values (:'race', 'Ana', '5K', 1490, :'ana');
select tests.authenticate_as(:'ana');
select is((select value from public.activity_leaderboard('races', 'week') where is_me), 1::numeric, 'run + official result for the same race: counted once');
select is((select value from public.activity_leaderboard('km', 'week') where is_me), 5.0, 'the official result''s distance is used (5K), not added to the run');
select throws_ok($$select * from public.activity_leaderboard('pace', 'week')$$, '22023', null, 'only km and races');

-- Top N + own rank.
select tests.clear_authentication();
update public.app_settings set value = '1' where key = 'leaderboards.top_n';
select tests.authenticate_as(:'ana');
select is((select array_agg(rank || ':' || name order by rank) from public.activity_leaderboard('km', 'week')), array['1:ben38', '3:AnaRuns'], 'top N plus your own rank');
select tests.clear_authentication();
update public.app_settings set value = '20' where key = 'leaderboards.top_n';

-- Blocks.
select tests.authenticate_as(:'cat');
select public.block_user(:'ana');
select is((select count(*)::int from public.activity_leaderboard('km', 'week') where name = 'AnaRuns'), 0, 'blocked people disappear from each other''s boards');
select tests.authenticate_as(:'ana');
select is((select count(*)::int from public.activity_leaderboard('km', 'week') where name = 'cat38'), 0, 'both ways');

-- Opt out.
select public.set_leaderboard_opt_in(false);
select is((select count(*)::int from public.activity_leaderboard('km', 'week') where is_me), 0, 'opting out removes you at once');
select ok((public.my_leaderboard_choice() ->> 'changed_at') is not null, 'when you opted in or out is recorded');
select is(public.export_my_data() -> 'profile' ->> 'leaderboard_opt_in', 'false', 'the choice is in the data export');
select tests.clear_authentication();
select is((select count(*)::int from information_schema.role_column_grants where table_name = 'profiles' and column_name like 'leaderboard%' and grantee = 'authenticated' and privilege_type = 'UPDATE'), 0, 'the choice changes only through the functions');

-- Scenario S06 (message 2026-12-21-15): a week starts Monday 00:00 Trinidad and Tobago time. 23:59 on Sunday is last
-- week, 00:01 on Monday is this week.
select is(to_char(public.leaderboard_period_start('week') at time zone 'America/Port_of_Spain', 'ID HH24:MI'), '1 00:00', 'the week starts Monday 00:00 local time');
select is(to_char(public.leaderboard_period_start('month') at time zone 'America/Port_of_Spain', 'DD HH24:MI'), '01 00:00', 'the month starts on the 1st at 00:00 local time');
update public.runs set started_at = public.leaderboard_period_start('week') - interval '1 minute', ended_at = public.leaderboard_period_start('week') + interval '39 minutes' where user_id = :'ben';
select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.activity_leaderboard('km', 'week') where is_me), 0, 'a race run started Sunday 23:59 is not in this week');
select tests.clear_authentication();
update public.runs set started_at = public.leaderboard_period_start('week') + interval '1 minute', ended_at = public.leaderboard_period_start('week') + interval '41 minutes' where user_id = :'ben';
select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.activity_leaderboard('km', 'week') where is_me), 1, 'a race run started Monday 00:01 is');
select tests.clear_authentication();

select * from finish();
rollback;
