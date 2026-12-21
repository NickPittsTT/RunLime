-- IR-06 (independent review, owner message 2026-12-21-15): My Stats totals and personal bests come from the FULL
-- history (the phone's list stops at the newest 500): 499, 500, 501 and 1,000 activities; walks; pending run ids
-- already on the server (no double count); an older best on a replacement phone; owner-only.
begin;
\ir _helpers.psql
select plan(15);

select tests.create_user('ana65@runlime.test') as ana \gset
select tests.create_user('ben65@runlime.test') as ben \gset

-- n one-km runs for a runner, one a day, the oldest at p_oldest seconds and the rest at 300 s (speed checks: counted).
create function pg_temp.add_runs(p_user uuid, p_n int, p_oldest int default 300, p_activity text default 'run') returns void language sql as $$
  insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits, point_count, activity_type)
  select gen_random_uuid(), p_user, now() - make_interval(days => 3000 - i), now() - make_interval(days => 3000 - i) + interval '10 minutes',
         1000, case when i = 1 then p_oldest else 300 end, case when i = 1 then p_oldest else 300 end,
         jsonb_build_array(case when i = 1 then p_oldest else 300 end), 2, p_activity
    from generate_series(1, p_n) i;
  update public.runs set speed_status = 'counted' where user_id = p_user and speed_status <> 'counted';
$$;
create function pg_temp.stats(p_user uuid, p_pending uuid[] default '{}') returns jsonb language plpgsql as $$
begin
  perform tests.authenticate_as(p_user);
  return public.my_run_stats(p_pending);
end $$;

select pg_temp.add_runs(:'ana', 499);
select is((pg_temp.stats(:'ana') ->> 'runs')::int, 499, '499 runs are all counted');
reset role;
select pg_temp.add_runs(:'ana', 1);
select is((pg_temp.stats(:'ana') ->> 'distance_m')::int, 500000, '500 runs: 500 km');
reset role;
select pg_temp.add_runs(:'ana', 1);
select is((pg_temp.stats(:'ana') ->> 'runs')::int, 501, '501 runs: the 501st is counted (the list on the phone stops at 500)');
reset role;
select pg_temp.add_runs(:'ana', 499);
select is((pg_temp.stats(:'ana') ->> 'runs')::int, 1000, '1,000 runs counted');
select is((pg_temp.stats(:'ana') ->> 'moving_seconds')::int, 300000, '1,000 runs: total moving time over the whole history');
reset role;

-- Walks: distance and time count, runs and walks are counted separately, a walk never sets a personal best.
select pg_temp.add_runs(:'ana', 2, 120, 'walk');
select is((pg_temp.stats(:'ana') ->> 'walks')::int, 2, 'walks are counted separately');
select is((pg_temp.stats(:'ana') ->> 'runs')::int, 1000, 'and not as runs');
select is((pg_temp.stats(:'ana') ->> 'distance_m')::int, 1002000, 'walk distance is in the total');
select is((pg_temp.stats(:'ana') -> 'pbs' -> 0 ->> 'seconds')::int, 300, 'a fast walk never sets a running personal best');
reset role;

-- Replacement phone: 501 runs on the server, the oldest at 240 s. The best comes from the server, not the phone's list.
select tests.create_user('cal65@runlime.test') as cal \gset
select pg_temp.add_runs(:'cal', 501, 240);
select is((pg_temp.stats(:'cal') ->> 'distance_m')::int, 501000, 'replacement phone: 501 km');
select is(pg_temp.stats(:'cal') -> 'pbs' -> 0 -> 'seconds', '240'::jsonb, 'replacement phone: fastest 1 km is the oldest run, 4:00');
reset role;

-- Pending runs: ids the phone still holds that the server already has are returned, so the phone never counts them twice.
select id as saved from public.runs where user_id = :'cal' limit 1 \gset
select gen_random_uuid() as notyet \gset
select is(pg_temp.stats(:'cal', array[:'saved'::uuid, :'notyet'::uuid]) -> 'on_server', jsonb_build_array(:'saved'::uuid),
  'a pending run already saved on the server is reported (no double count); one not saved is not');
reset role;

-- Owner-only: another runner sees only their own (empty) stats and never learns another runner's run ids.
select is((pg_temp.stats(:'ben', array[:'saved'::uuid]) ->> 'runs')::int, 0, 'another runner''s stats are their own');
select is(pg_temp.stats(:'ben', array[:'saved'::uuid]) -> 'on_server', '[]'::jsonb, 'and never confirm another runner''s run ids');

reset role;

-- MR7-08: an account that has not completed its profile is refused, like the other run functions.
select tests.create_user('dee65@runlime.test', '1990-01-01', false) as dee \gset
select tests.authenticate_as(:'dee');
select throws_ok($$ select public.my_run_stats() $$, '28000', 'Not signed in', 'an account without a profile is refused');

select * from finish();
rollback;
