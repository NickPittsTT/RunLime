-- T-5 (owner's walk, message 2026-12-23-05; BR-3 of 2026-12-23-06): how long a run had no position.
-- missing_seconds is stored with the run (checked), older apps without it still upload, owner-only, in the data export.
begin;
\ir _helpers.psql
select plan(9);

select tests.create_user('ana71@runlime.test') as ana \gset
select tests.create_user('ben71@runlime.test') as ben \gset
select gen_random_uuid() as run1 \gset
select gen_random_uuid() as run2 \gset
\set r '{"started_at":"2026-10-30T10:00:00Z","ended_at":"2026-10-30T10:30:00Z","distance_m":5010,"moving_seconds":1500,"elapsed_seconds":1620,"avg_pace_sec_per_km":299,"splits":[300,301,298,299,300],"steps":null,"calories_est":360,"calories_basis":"general","route_polyline":"_p~iF~ps|U_ulLnnqC_p~iF~ps|U","point_count":4}'

select tests.authenticate_as(:'ana');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run1', 'missing_seconds', 1440));
select is((select missing_seconds from public.runs where id = :'run1'), 1440, 'the time without a position is stored with the run');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run2'));
select is((select missing_seconds from public.runs where id = :'run2'), null::integer, 'an older app that sends none still uploads (not known)');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'missing_seconds', -1))$$, :'r', :'run1'),
  '22023', 'Run duration is not valid', 'a negative time is refused');
-- The run lasts 1800 s from start to end; 60 s are allowed for clocks, as for the moving time.
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'missing_seconds', 1861))$$, :'r', :'run1'),
  '22023', 'Run duration is not valid', 'more than the run itself is refused');
select throws_ok(format($$select public.upsert_run(%L::jsonb || jsonb_build_object('id', %L, 'missing_seconds', 'x'))$$, :'r', :'run1'),
  '22P02', null, 'a time that is not a number is refused');
select is((select missing_seconds from public.runs where id = :'run1'), 1440, 'and the stored time is unchanged');
select is((select r -> 'missing_seconds' from jsonb_array_elements(public.export_my_data() -> 'runs') r where r ->> 'id' = :'run1'),
  '1440'::jsonb, 'it is in the data export');
select public.upsert_run(:'r'::jsonb || jsonb_build_object('id', :'run1', 'missing_seconds', 1860));
select is((select missing_seconds from public.runs where id = :'run1'), 1860, 'sending the run again updates it, up to the limit');

select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.runs where id = :'run1'), 0, 'another runner can''t read it (the run stays private)');

select * from finish();
rollback;
