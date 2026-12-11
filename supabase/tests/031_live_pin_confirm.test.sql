-- Owner test P0.3 (message 2026-12-11-01): moving a live race's start pin clears both ticks and waits for
-- "Confirm the new pin" (both ticks, audit-logged); check-in keeps the old pin until then.
begin;
\ir _helpers.psql
select plan(19);

select tests.create_user('admin31@runlime.test') as admin \gset
select tests.create_user('ana31@runlime.test') as ana \gset
select tests.create_user('bob31@runlime.test') as bob \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Pin Move 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Pin Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset

-- Draft: a move applies at once (and clears ticks, as before).
select public.save_event(:'race', :'ev'::jsonb || jsonb_build_object('region_id', tests.area_id('Central'), 'start_lat', 10.6710), '[{"km":5,"label":"5K"}]');
select is((select start_lat from public.events where id = :'race'), 10.6710::double precision, 'draft: the pin moves at once');
select is((select pending_start_lat from public.events where id = :'race'), null, 'draft: nothing waits');
select public.save_event(:'race', :'ev'::jsonb || jsonb_build_object('region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]');
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() + interval '30 minutes' where id = :'race';

-- Live race: the organiser/admin moves the pin about 2 km north.
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(:'race', :'ev'::jsonb || jsonb_build_object('region_id', tests.area_id('Central'), 'starts_at', now() + interval '30 minutes', 'start_lat', 10.6880), '[{"km":5,"label":"5K"}]');
select tests.clear_authentication();
select is((select start_lat from public.events where id = :'race'), 10.6700::double precision, 'live: the old pin stays in use');
select is((select pending_start_lat from public.events where id = :'race'), 10.6880::double precision, 'live: the new pin waits for confirmation');
select is((select pin_start_line_at from public.events where id = :'race'), null, 'moving the pin clears "on the start line"');
select is((select pin_checked_at from public.events where id = :'race'), null, 'and "Pin checked"');
select ok(exists (select 1 from audit.log where table_name = 'events' and row_id = :'race' and after ->> 'pending_start_lat' = '10.688'), 'the waiting pin is audit-logged');

-- Check-in keeps using the old pin.
select tests.authenticate_as(:'ana');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'near the old pin: checked in');
select tests.authenticate_as(:'bob');
select is(public.check_in(:'race', 10.6885, -61.5100, 10) ->> 'result', 'too_far', 'near the new (unconfirmed) pin: too far');

-- The single ticks are blocked while a new pin waits; the confirm step needs both ticks and an MFA admin.
select tests.authenticate_as(:'admin', 'aal2');
select throws_ok(format($$select public.confirm_event_pin(%L, 'checked')$$, :'race'), '22023', null, 'a single tick can''t confirm the old pin while a new one waits');
select throws_ok(format($$select public.confirm_new_event_pin(%L, true, false)$$, :'race'), '22023', null, 'one tick is not enough');
select throws_ok(format($$select public.confirm_new_event_pin(%L, false, true)$$, :'race'), '22023', null, 'nor the other');
select tests.authenticate_as(:'admin', 'aal1');
select throws_ok(format($$select public.confirm_new_event_pin(%L, true, true)$$, :'race'), '42501', null, 'admin without MFA can''t confirm');
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.confirm_new_event_pin(%L, true, true)$$, :'race'), '42501', null, 'runners can''t confirm');
select tests.authenticate_as(:'admin', 'aal2');
select lives_ok(format($$select public.confirm_new_event_pin(%L, true, true)$$, :'race'), 'both ticks: the new pin is confirmed');
select tests.clear_authentication();
select is((select start_lat::text || ' ' || (pending_start_lat is null)::text || ' ' || (pin_start_line_at is not null and pin_checked_at is not null)::text from public.events where id = :'race'),
          '10.688 true true', 'the new pin is in use, nothing waits, both ticks recorded');
select ok(exists (select 1 from audit.log where table_name = 'events' and row_id = :'race' and reason = 'New start pin confirmed (both ticks)' and after ->> 'start_lat' = '10.688'), 'the confirmation is audit-logged with a reason');
select is((select status from public.check_ins where user_id = :'bob' and event_id = :'race'), 'approved_after_correction', 'Bob''s failed attempt near the new pin is re-tested and approved');

-- Keep the old pin instead.
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(:'race', :'ev'::jsonb || jsonb_build_object('region_id', tests.area_id('Central'), 'starts_at', now() + interval '30 minutes', 'start_lat', 10.6500), '[{"km":5,"label":"5K"}]');
select public.discard_new_event_pin(:'race');
select tests.clear_authentication();
select is((select start_lat::text || ' ' || (pending_start_lat is null)::text from public.events where id = :'race'), '10.688 true', '"Keep the old pin" drops the waiting pin');

select * from finish();
rollback;
