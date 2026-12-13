-- Owner message 2026-12-12-04, slice 6.17: shoe mileage (private; default pair; reminder; export; deletion).
begin;
\ir _helpers.psql
select plan(17);

select tests.create_user('ana45@runlime.test') as ana \gset
select tests.create_user('ben45@runlime.test') as ben \gset

select is((select value::int from public.app_settings where key = 'shoes.default_reminder_km'), 600, 'reminder: 600 km by default (setting)');
select ok((select relrowsecurity from pg_class where oid = 'public.shoes'::regclass), 'shoes: RLS on');

select tests.authenticate_as(:'ana');
select throws_ok($$select * from public.shoes$$, '42501', null, 'shoes: no direct table access');
select public.save_shoe(null, 'Blue trainers', 120, null, true) as s1 \gset
select public.save_shoe(null, 'Race flats', 0, 300, false) as s2 \gset
select is((select (x ->> 'reminder_km')::int from jsonb_array_elements(public.my_shoes()) x where x ->> 'id' = :'s1'), 600, 'a new pair starts with the default reminder');
select throws_ok($$select public.save_shoe(null, '   ', 0, null, false)$$, '22023', null, 'a name is required');

-- Runs go on the default pair
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '2 hours', 'ended_at', now() - interval '30 minutes',
  'distance_m', 10000, 'moving_seconds', 3000, 'elapsed_seconds', 3100, 'avg_pace_sec_per_km', 300, 'splits', '[300,300,300,300,300,300,300,300,300,300]'::jsonb)) as r1 \gset
select is((select (x ->> 'km')::numeric from jsonb_array_elements(public.my_shoes()) x where x ->> 'id' = :'s1'), 130.0, 'km = km before RunLime + runs on the pair');
select is((select (x ->> 'runs')::int from jsonb_array_elements(public.my_shoes()) x where x ->> 'id' = :'s1'), 1, 'the run counts on the default pair');

-- Move the run to the other pair
select lives_ok(format($$select public.set_run_shoe(%L, %L)$$, :'r1', :'s2'), 'a run can move to another pair');
select is((select (x ->> 'km')::numeric from jsonb_array_elements(public.my_shoes()) x where x ->> 'id' = :'s2'), 10.0, 'and its km move with it');

-- One default at a time
select public.save_shoe(:'s2', 'Race flats', 0, 300, true);
select is((select count(*)::int from jsonb_array_elements(public.my_shoes()) x where (x ->> 'is_default')::boolean), 1, 'only one default pair');

-- Others can't see or use Ana's shoes
select tests.authenticate_as(:'ben');
select is(public.my_shoes(), '[]'::jsonb, 'others see none of your shoes');
select throws_ok(format($$select public.save_shoe(%L, 'Mine now', 0, null, true)$$, :'s1'), 'P0002', null, 'others can''t change your shoes');
select throws_ok(format($$select public.set_run_shoe(%L, null)$$, :'r1'), 'P0002', null, 'others can''t move your runs');
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '2 hours', 'ended_at', now() - interval '30 minutes',
  'distance_m', 5000, 'moving_seconds', 1500, 'elapsed_seconds', 1500, 'avg_pace_sec_per_km', 300, 'splits', '[300,300,300,300,300]'::jsonb)) as rb \gset
select is((select shoe_id from public.runs where id = :'rb'), null::uuid, 'a runner without shoes: runs have none');

-- Export and deletion
select tests.authenticate_as(:'ana');
select is(jsonb_array_length(public.export_my_data() -> 'shoes'), 2, 'export: the shoes are in "Download my data"');
select lives_ok(format($$select public.delete_shoe(%L)$$, :'s2'), 'a pair can be deleted');
select tests.clear_authentication();
select is((select shoe_id from public.runs where id = :'r1'), null::uuid, 'its runs stay, without shoes');

select * from finish();
rollback;
