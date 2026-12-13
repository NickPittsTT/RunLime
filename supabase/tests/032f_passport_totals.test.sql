-- External review T7 (message 2026-12-12-03 §2e): the race passport shows real totals (GPS check-ins, tracked km),
-- not a fixed 0; still only for those allowed to see it.
begin;
\ir _helpers.psql
select plan(4);

select tests.create_user('ana32f@runlime.test') as ana \gset
select tests.create_user('ben32f@runlime.test') as ben \gset
select tests.create_user('admin32f@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Passport 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Savannah","start_lat":10.67,"start_lng":-61.51,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() - interval '20 minutes' where id = :'race';

select tests.authenticate_as(:'ana');
select is((public.profile_passport(:'ana') ->> 'races_attended')::int, 0, 'no check-ins yet: 0 races');
select public.check_in(:'race', 10.67, -61.51, 5);
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '2 days', 'ended_at', now() - interval '2 days' + interval '30 minutes',
  'distance_m', 5040, 'moving_seconds', 1500, 'elapsed_seconds', 1600, 'splits', '[]'::jsonb, 'route_polyline', '', 'point_count', 0));
select is((public.profile_passport(:'ana') ->> 'races_attended')::int, 1, 'a GPS check-in counts as a race attended');
select is((public.profile_passport(:'ana') ->> 'total_km')::numeric, 5.0, 'tracked runs add up to total km (one decimal)');

select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.profile_passport(%L)$$, :'ana'), '42501', null, 'a private account''s totals stay hidden from non-followers');

select * from finish();
rollback;
