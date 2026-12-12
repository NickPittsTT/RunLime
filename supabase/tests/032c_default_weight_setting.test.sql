-- Owner message 2026-12-12-03 §2d: default body weight for calorie estimates is a public setting, 70 kg.
begin;
\ir _helpers.psql
select plan(3);
select is((select value from public.app_settings where key = 'runs.default_weight_kg'), '70'::jsonb, 'default 70 kg');
select ok((select is_public from public.app_settings where key = 'runs.default_weight_kg'), 'readable by the app');
select tests.create_user('ana32c@runlime.test') as ana \gset
select tests.authenticate_as(:'ana');
select is((select value from public.app_settings where key = 'runs.default_weight_kg'), '70'::jsonb, 'a signed-in runner can read it');
select * from finish();
rollback;
