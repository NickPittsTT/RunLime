-- Owner message 2026-12-12-02: lock-screen stats off switch is a public setting, default on.
begin;
\ir _helpers.psql
select plan(3);
select is((select value from public.app_settings where key = 'tracker.lockscreen_stats_enabled'), 'true'::jsonb, 'default on');
select ok((select is_public from public.app_settings where key = 'tracker.lockscreen_stats_enabled'), 'readable by the app');
select tests.create_user('ana32b@runlime.test') as ana \gset
select tests.authenticate_as(:'ana');
select is((select value from public.app_settings where key = 'tracker.lockscreen_stats_enabled'), 'true'::jsonb, 'a signed-in runner can read it');
select * from finish();
rollback;
