-- External review T3 (message 2026-12-12-03 §2e): uploaded runs keep each route point's time (seconds from start)
-- so GPX export carries <time>; older apps without times still upload; owner-only; in the data export.
begin;
\ir _helpers.psql
select plan(6);

select tests.create_user('ana32d@runlime.test') as ana \gset
select tests.create_user('ben32d@runlime.test') as ben \gset
select gen_random_uuid() as run1 \gset
select gen_random_uuid() as run2 \gset
\set r '{"started_at":"2026-10-30T10:00:00Z","ended_at":"2026-10-30T10:30:00Z","distance_m":5010,"moving_seconds":1500,"elapsed_seconds":1620,"avg_pace_sec_per_km":299,"splits":[300,301,298,299,300],"steps":null,"calories_est":360,"calories_basis":"general","route_polyline":"_p~iF~ps|U_ulLnnqC","point_count":2}'

select tests.authenticate_as(:'ana');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run1', 'route_times_s', jsonb_build_array(0, 1620)));
select is((select route_times_s from public.runs where id = :'run1'), array[0, 1620], 'point times are stored with the run');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run2'));
select is((select route_times_s from public.runs where id = :'run2'), null::integer[], 'an older app without point times still uploads');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'route_times_s', jsonb_build_array('x')))$$, :'r', :'run1'),
  '22P02', null, 'point times that are not numbers are refused');
select is((select route_times_s from public.runs where id = :'run1'), array[0, 1620], 'and the stored times are unchanged');
select is((select r -> 'route_times_s' from jsonb_array_elements(public.export_my_data() -> 'runs') r where r ->> 'id' = :'run1'),
  '[0, 1620]'::jsonb, 'point times are in the data export');

select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.runs where id = :'run1'), 0, 'another runner can''t read them (the run stays private)');

select * from finish();
rollback;
