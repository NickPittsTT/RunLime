-- Owner test B4.4 (message 2026-12-11-01): postponing a race voids its check-ins and pending help requests
-- (audit-logged, reason "race postponed"), tells the runner, and check-in reopens for the new date's window.
-- "Back on, on the original date" does not restore voided check-ins. Cancelling does not void.
begin;
\ir _helpers.psql
select plan(24);

select tests.create_user('admin30@runlime.test') as admin \gset
select tests.create_user('ana30@runlime.test') as ana \gset
select tests.create_user('bob30@runlime.test') as bob \gset
insert into public.user_roles values (:'admin', 'platform_admin');
select gen_random_uuid() as run1 \gset

\set ev '{"name":"Postpone 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Postpone Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() + interval '30 minutes' where id = :'race';

-- Ana checks in and records a run; Bob is too far and asks for help.
select tests.authenticate_as(:'ana');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'Ana checks in for the original date');
select public.upsert_run(jsonb_build_object('id', :'run1', 'started_at', now() - interval '1 minute', 'ended_at', now(), 'distance_m', 200, 'moving_seconds', 60, 'elapsed_seconds', 60));
select tests.authenticate_as(:'bob');
select is(public.check_in(:'race', 10.6900, -61.5100, 10) ->> 'result', 'too_far', 'Bob is too far');
select isnt(public.request_checkin_help(:'race', 'At the start tent'), null, 'Bob asks for help');
select tests.clear_authentication();
select is((select event_id from public.runs where id = :'run1'), :'race'::uuid, 'Ana''s run counts for the race before the postponement');

-- Postpone to a new date.
select tests.authenticate_as(:'admin', 'aal2');
select lives_ok(format($$select public.change_event_status(%L, 'postponed', 'Flooding on the course', now() + interval '2 days')$$, :'race'), 'race postponed to a new date');
select tests.clear_authentication();
select is((select count(*)::int from public.check_ins where event_id = :'race'), 0, 'check-ins for the original date are voided');
select is((select status || ' / ' || decision_reason from public.checkin_help_requests where user_id = :'bob'), 'voided / race postponed', 'the pending help request is voided');
select ok(exists (select 1 from audit.log where table_name = 'check_ins' and action = 'delete' and reason = 'race postponed'), 'the voided check-in stays in the audit log with reason "race postponed"');
select ok(exists (select 1 from audit.log where table_name = 'checkin_help_requests' and action = 'update' and reason = 'race postponed'), 'and so does the voided help request');
select is((select count(*)::int from public.notifications where user_id = :'ana' and kind = 'checkin_update'), 1, 'Ana is told to check in again');
select is((select count(*)::int from public.notifications where user_id = :'bob' and kind = 'checkin_update'), 1, 'Bob is told too');
select is((select event_id from public.runs where id = :'run1'), null, 'Ana''s run no longer counts for the race');

select is((select count(*)::int from public.notifications where user_id in (:'ana', :'bob') and kind = 'race_postponed'), 0, 'T-1: and only once ("Check in again" already says it is postponed)');

-- Check-in follows the new date.
select tests.authenticate_as(:'ana');
select is((public.my_checkin_status(:'race') ->> 'checked_in')::boolean, false, 'the app shows Ana as not checked in');
select is((public.my_checkin_status(:'race') ->> 'opens_at')::timestamptz, now() + interval '2 days' - interval '60 minutes', 'check-in opens 1 hour before the new date');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'too_early', 'checking in now (the original date) is refused: too early for the new date');

select tests.authenticate_as(:'bob');
select is(public.my_checkin_status(:'race') ->> 'help_request', null, 'Bob''s race page no longer shows the old help request');

-- Back on, on the original date: nothing is restored; runners check in again.
select tests.authenticate_as(:'admin', 'aal2');
select public.change_event_status(:'race', 'published', null);
select tests.clear_authentication();
select is((select count(*)::int from public.check_ins where event_id = :'race'), 0, '"Back on, on the original date" does not restore voided check-ins');
select is((select count(*)::int from public.notifications where user_id = :'ana' and kind = 'race_back_on'), 1, 'T-1: Ana never answered Going, but had checked in: she is told the race is back on');
select is((select count(*)::int from public.notifications where user_id = :'bob' and kind = 'race_back_on'), 1, 'T-1: Bob had asked for help checking in: told too');
select tests.authenticate_as(:'ana');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'Ana can check in again on the original date');

-- Cancelling does not void.
select tests.authenticate_as(:'admin', 'aal2');
select public.change_event_status(:'race', 'cancelled', 'Course not available');
select tests.clear_authentication();
select is((select count(*)::int from public.check_ins where event_id = :'race'), 1, 'cancelling keeps check-ins (only postponing voids them)');

select is((select count(*)::int from public.notifications where user_id = :'ana' and kind = 'race_cancelled'), 1, 'T-1: checked in and told before: one cancelled notice, not two');
select is((select count(*)::int from public.notifications where user_id = :'bob' and kind = 'race_cancelled'), 1, 'T-1: Bob hears about the cancellation');

select * from finish();
rollback;
