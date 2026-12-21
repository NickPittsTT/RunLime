-- IR-04 (independent review, owner message 2026-12-21-15): the route breaks at manual pauses and recording gaps.
-- route_breaks are stored with the run (checked), older apps without them still upload, owner-only, in the data export.
begin;
\ir _helpers.psql
select plan(9);

select tests.create_user('ana64@runlime.test') as ana \gset
select tests.create_user('ben64@runlime.test') as ben \gset
select gen_random_uuid() as run1 \gset
select gen_random_uuid() as run2 \gset
\set r '{"started_at":"2026-10-30T10:00:00Z","ended_at":"2026-10-30T10:30:00Z","distance_m":5010,"moving_seconds":1500,"elapsed_seconds":1620,"avg_pace_sec_per_km":299,"splits":[300,301,298,299,300],"steps":null,"calories_est":360,"calories_basis":"general","route_polyline":"_p~iF~ps|U_ulLnnqC_p~iF~ps|U","point_count":4}'

select tests.authenticate_as(:'ana');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run1', 'route_breaks', jsonb_build_array(2)));
select is((select route_breaks from public.runs where id = :'run1'), array[2], 'route breaks are stored with the run');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run2'));
select is((select route_breaks from public.runs where id = :'run2'), null::integer[], 'an older app without route breaks still uploads (one line)');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'route_breaks', jsonb_build_array(0)))$$, :'r', :'run1'),
  '22023', 'Route breaks are not valid', 'a break at the first point is refused');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'route_breaks', jsonb_build_array(4)))$$, :'r', :'run1'),
  '22023', 'Route breaks are not valid', 'a break past the last point is refused');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'route_breaks', jsonb_build_array(3, 2)))$$, :'r', :'run1'),
  '22023', 'Route breaks are not valid', 'breaks out of order (or repeated) are refused');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'route_breaks', jsonb_build_array('x')))$$, :'r', :'run1'),
  '22P02', null, 'breaks that are not numbers are refused');
select is((select route_breaks from public.runs where id = :'run1'), array[2], 'and the stored breaks are unchanged');
select is((select r -> 'route_breaks' from jsonb_array_elements(public.export_my_data() -> 'runs') r where r ->> 'id' = :'run1'),
  '[2]'::jsonb, 'route breaks are in the data export');

select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.runs where id = :'run1'), 0, 'another runner can''t read them (the run stays private)');

select * from finish();
rollback;
