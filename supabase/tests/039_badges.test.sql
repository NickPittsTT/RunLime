-- Slice 6.9: achievement badges (server-side award and revoke, settings thresholds, audit, visibility, hide, export).
-- Owner rule 2026-12-13-06: race activity only (race-linked runs and matched official results); Race Regular = check-ins.
begin;
\ir _helpers.psql
select plan(23);

select tests.create_user('admin39@runlime.test') as admin \gset
select tests.create_user('ana39@runlime.test') as ana \gset
select tests.create_user('ben39@runlime.test') as ben \gset
select tests.create_user('cat39@runlime.test') as cat \gset
insert into public.user_roles values (:'admin', 'platform_admin');
-- Ana is Private; Ben follows her (accepted); Cat follows nobody.
insert into public.follows (follower_id, followee_id, status) values (:'ben', :'ana', 'accepted');
-- Low thresholds for the test.
update public.app_settings set value = '2' where key = 'badges.road_regular_runs';
update public.app_settings set value = '10' where key = 'badges.century_km';
update public.app_settings set value = '10' where key = 'badges.race_regular_checkins';
update public.app_settings set value = '8' where key = 'badges.long_run_km';

-- Races (owner rule 2026-12-13-06: badges count race activity only).
\set ev '{"name":"Badge 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Badge Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as ea \gset
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as eb \gset
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as ec \gset
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as e1 \gset
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":21.1,"label":"Half"}]') as e2 \gset
select tests.clear_authentication();

select tests.authenticate_anon();
select throws_ok(format($$select public.user_badges_for(%L)$$, :'ana'), '42501', null, 'signed-out people can''t read badges');

select tests.authenticate_as(:'ana');
select is(jsonb_array_length(public.user_badges_for(:'ana') -> 'badges'), 0, 'no badges before any run');
-- Everyday exercise: a 12 km free run (counted for personal stats) earns no badge, not even First Stride or Long Run.
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '6 hours', 'ended_at', now() - interval '5 hours',
  'distance_m', 12000, 'moving_seconds', 3600, 'elapsed_seconds', 3600, 'splits', '[300,300,300,300,300,300,300,300,300,300,300,300]'::jsonb));
select is(jsonb_array_length(public.user_badges_for(:'ana') -> 'badges'), 0, 'a free run earns no badge');
select gen_random_uuid() as r1 \gset
select gen_random_uuid() as r2 \gset
select public.upsert_run(jsonb_build_object('id', :'r1', 'started_at', now() - interval '3 hours', 'ended_at', now() - interval '2 hours 35 minutes',
  'distance_m', 5000, 'moving_seconds', 1500, 'elapsed_seconds', 1500, 'splits', '[300,300,300,300,300]'::jsonb));
select tests.link_runs_to_race(:'ana', :'ea', now() - interval '3 hours');
select is((select array_agg(b ->> 'badge') from jsonb_array_elements(public.user_badges_for(:'ana') -> 'badges') b), array['first_stride'], 'First Stride after the first race-linked run');
-- A run faster than 2:35 /km doesn't count towards anything, even at a race.
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '2 hours', 'ended_at', now() - interval '1 hour 40 minutes',
  'distance_m', 9000, 'moving_seconds', 1200, 'elapsed_seconds', 1200, 'splits', '[133,133,133,133,133,133,133,133,133]'::jsonb));
select tests.link_runs_to_race(:'ana', :'ec', now() - interval '3 hours');
select is(jsonb_array_length(public.user_badges_for(:'ana') -> 'badges'), 1, 'a rejected race run earns nothing (not Long Run, not Road Regular)');
-- An 8.5 km race run averaging 5:00 /km with one 2:50 split: speed review, earns nothing until approved.
select public.upsert_run(jsonb_build_object('id', :'r2', 'started_at', now() - interval '90 minutes', 'ended_at', now() - interval '40 minutes',
  'distance_m', 8500, 'moving_seconds', 2550, 'elapsed_seconds', 2550, 'splits', '[300,170,300,300,300,300,300,300]'::jsonb));
select tests.link_runs_to_race(:'ana', :'eb', now() - interval '3 hours');
select is(jsonb_array_length(public.user_badges_for(:'ana') -> 'badges'), 1, 'a race run waiting for speed review earns nothing yet');
select tests.authenticate_as(:'admin', 'aal2');
select public.review_run_speed(:'r2', true, 'Splits consistent');
select tests.authenticate_as(:'ana');
select is((select array_agg(b ->> 'badge' order by b ->> 'badge') from jsonb_array_elements(public.user_badges_for(:'ana') -> 'badges') b),
          array['century_club', 'first_stride', 'long_run_21k', 'road_regular'], 'approved: 2 races, 13.5 km, one long race run -> Road Regular, Century Club, Long Run');
select is((public.user_badges_for(:'ana') -> 'progress' ->> 'counted_km')::numeric, 13.5, 'progress counts race km only (the 12 km free run is left out)');
select tests.clear_authentication();
select ok(exists (select 1 from audit.log where table_name = 'user_badges' and reason = 'badge awarded'), 'awards are audit-logged');
-- Deleting the run revokes what it earned.
delete from public.runs where id = :'r2';
select tests.authenticate_as(:'ana');
select is((select array_agg(b ->> 'badge' order by b ->> 'badge') from jsonb_array_elements(public.user_badges_for(:'ana') -> 'badges') b),
          array['first_stride'], 'deleting a run revokes the badges it earned');
select tests.clear_authentication();
select ok(exists (select 1 from audit.log where table_name = 'user_badges' and reason like 'badge revoked%'), 'revokes are audit-logged with a reason');
-- An official half-marathon result Ana matched ("This is me") counts as race activity: Long Run 21K.
insert into public.official_result_sets (event_id, permission_at, row_count) values (:'e2', now(), 1);
insert into public.official_results (event_id, name, distance_label, time_s, claimed_by) values (:'e2', 'Ana', 'Half marathon', 7200, :'ana');
select tests.authenticate_as(:'ana');
select ok(public.user_badges_for(:'ana') -> 'badges' @> '[{"badge":"long_run_21k"}]', 'a matched official half-marathon result earns Long Run 21K');
select tests.clear_authentication();
update public.official_results set claimed_by = null where event_id = :'e2';
select tests.authenticate_as(:'ana');
select ok(not (public.user_badges_for(:'ana') -> 'badges' @> '[{"badge":"long_run_21k"}]'), 'un-matching the result revokes it');

-- Check-ins: Race Regular (unchanged rule); admin-confirmed ones count and are labelled; a voided (deleted) check-in revokes.
-- Ana already has 3 GPS check-ins from the race runs above, so the threshold is 5 here.
select tests.clear_authentication();
update public.app_settings set value = '5' where key = 'badges.race_regular_checkins';
insert into public.check_ins (user_id, event_id, status) values (:'ana', :'e1', 'gps'), (:'ana', :'e2', 'manual');
select tests.authenticate_as(:'ana');
select ok(public.user_badges_for(:'ana') -> 'badges' @> '[{"badge":"race_regular"}]', 'Race Regular from check-ins (admin-confirmed ones count)');
select is((public.user_badges_for(:'ana') -> 'progress' ->> 'admin_confirmed_check_ins')::int, 1, 'admin-confirmed check-ins are labelled in the runner''s progress');
select tests.clear_authentication();
delete from public.check_ins where user_id = :'ana' and event_id = :'e2';
select tests.authenticate_as(:'ana');
select ok(not (public.user_badges_for(:'ana') -> 'badges' @> '[{"badge":"race_regular"}]'), 'a voided check-in revokes Race Regular');

-- Visibility follows account privacy; the runner can hide them.
select tests.authenticate_as(:'ben');
select is((public.user_badges_for(:'ana') ->> 'visible')::boolean, true, 'an approved follower sees a Private runner''s badges');
select ok(public.user_badges_for(:'ana') -> 'progress' = 'null'::jsonb, 'only the runner sees their progress');
select tests.authenticate_as(:'cat');
select is(public.user_badges_for(:'ana'), '{"visible": false, "badges": []}'::jsonb, 'a stranger doesn''t see a Private runner''s badges');
select tests.authenticate_as(:'ana');
select public.set_badges_hidden(true);
select tests.authenticate_as(:'ben');
select is((public.user_badges_for(:'ana') ->> 'visible')::boolean, false, 'hidden: followers no longer see them');
select tests.authenticate_as(:'ana');
select is(public.export_my_data() -> 'badges' -> 0 ->> 'badge', 'first_stride', 'badges are in the data export');
select throws_ok($$select * from public.user_badges$$, '42501', null, 'no direct table access');
select tests.clear_authentication();
delete from public.profiles where id = :'ana';
select is((select count(*)::int from public.user_badges where user_id = :'ana'), 0, 'account deletion removes the badges');

select * from finish();
rollback;
