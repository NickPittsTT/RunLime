-- Slice 6.3: activity leaderboards. Opt-in, counted runs only, GPS check-ins only, everyone/following, blocks, top N.
begin;
\ir _helpers.psql
select plan(18);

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
-- Check-ins: Ana by GPS, Ben added by an admin (manual: not counted).
insert into public.check_ins (user_id, event_id, status) values (:'ana', :'race', 'gps'), (:'ben', :'race', 'manual');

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
select is((select value from public.activity_leaderboard('km', 'week') where is_me), 5.0, 'a run faster than 2:35 /km never counts');
select is((select value from public.activity_leaderboard('km', 'month') where is_me), 5.0, 'monthly');
select is((select value from public.activity_leaderboard('km', 'year') where is_me), 5.0, 'yearly');
select is((select array_agg(name order by rank) from public.activity_leaderboard('km', 'week', 'following')), array['ben38', 'AnaRuns'], 'following: accepted follows only (Cat''s request is pending)');
select is((select array_agg(name) from public.activity_leaderboard('races', 'week')), array['AnaRuns'], 'races: GPS check-ins only (Ben''s admin-entered check-in doesn''t count)');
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

select * from finish();
rollback;
