-- Slice 6.28 (owner message 2026-12-13-06 §2): Run or Walk is saved with each run and exported.
begin;
\ir _helpers.psql
select plan(8);

select tests.create_user('walker51@runlime.test') as u \gset
select tests.authenticate_as(:'u');

-- Older apps send no type: saved as a run.
select public.upsert_run(jsonb_build_object('id', 'a5100000-0000-4000-8000-000000000001', 'started_at', now() - interval '2 hours',
  'ended_at', now() - interval '90 minutes', 'distance_m', 5000, 'moving_seconds', 1800, 'elapsed_seconds', 1800, 'splits', '[]'::jsonb));
select is((select activity_type from public.runs where id = 'a5100000-0000-4000-8000-000000000001'), 'run', 'no type sent (older app): saved as a run');

-- A walk.
select public.upsert_run(jsonb_build_object('id', 'a5100000-0000-4000-8000-000000000002', 'started_at', now() - interval '60 minutes',
  'ended_at', now() - interval '10 minutes', 'distance_m', 4000, 'moving_seconds', 2880, 'elapsed_seconds', 3000, 'splits', '[]'::jsonb,
  'activity_type', 'walk'));
select is((select activity_type from public.runs where id = 'a5100000-0000-4000-8000-000000000002'), 'walk', 'Walk chosen at Start: saved as a walk');

-- Changed on the summary and uploaded again (same id): the type follows.
select public.upsert_run(jsonb_build_object('id', 'a5100000-0000-4000-8000-000000000002', 'started_at', now() - interval '60 minutes',
  'ended_at', now() - interval '10 minutes', 'distance_m', 4000, 'moving_seconds', 2880, 'elapsed_seconds', 3000, 'splits', '[]'::jsonb,
  'activity_type', 'run'));
select is((select activity_type from public.runs where id = 'a5100000-0000-4000-8000-000000000002'), 'run', 'a later upload with another type updates it');

select throws_ok($$ select public.upsert_run(jsonb_build_object('id', 'a5100000-0000-4000-8000-000000000003', 'started_at', now() - interval '20 minutes',
  'ended_at', now() - interval '5 minutes', 'distance_m', 1000, 'moving_seconds', 600, 'elapsed_seconds', 600, 'splits', '[]'::jsonb,
  'activity_type', 'swim')) $$, '22023', 'Activity type is not valid', 'only run or walk');

select is((select activity_type from public.runs where id = 'a5100000-0000-4000-8000-000000000001'), 'run', 'the runner can read the type of their own runs');
select is(jsonb_array_length(public.export_my_data() -> 'runs'), 2, 'data export lists both runs');
select ok((select bool_and(r ? 'activity') from jsonb_array_elements(public.export_my_data() -> 'runs') r), 'each exported run has its activity');
select ok(public.export_my_data() ? 'chats', 'the export still includes chat data (wrapper kept)');

select * from finish();
rollback;
