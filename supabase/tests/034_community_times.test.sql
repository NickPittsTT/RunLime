-- Phase 6.2: community times (check-in required, Tracked/Typed in, same speed tiers, hidden until approved,
-- withdraw, blocks, signed-in only).
begin;
\ir _helpers.psql
select plan(22);

select tests.create_user('admin34@runlime.test') as admin \gset
select tests.create_user('ana34@runlime.test') as ana \gset
select tests.create_user('ben34@runlime.test') as ben \gset
select tests.create_user('cat34@runlime.test') as cat \gset
select tests.create_user('dan34@runlime.test') as dan \gset
insert into public.user_roles values (:'admin', 'platform_admin');
update public.profiles set nickname = 'AnaRuns' where id = :'ana';

\set ev '{"name":"Board 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Board Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"},{"km":10,"label":"10K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() + interval '10 minutes' where id = :'race';

-- Check in (before the start), then the race starts.
select tests.authenticate_as(:'ana');
select public.check_in(:'race', 10.6705, -61.5100, 10);
select throws_ok(format($$select public.share_community_time(%L, 5, 'typed', null, 1500)$$, :'race'), '22023', null, 'not before the race starts');
select tests.authenticate_as(:'ben');
select public.check_in(:'race', 10.6705, -61.5100, 10);
select tests.authenticate_as(:'cat');
select public.check_in(:'race', 10.6705, -61.5100, 10);
select tests.clear_authentication();
update public.events set starts_at = now() - interval '40 minutes' where id = :'race';

-- Ana: a tracked run linked to the race (5.1 km in 25:30).
select gen_random_uuid() as arun \gset
select tests.authenticate_as(:'ana');
select public.upsert_run(jsonb_build_object('id', :'arun', 'started_at', now() - interval '35 minutes', 'ended_at', now() - interval '5 minutes',
  'distance_m', 5100, 'moving_seconds', 1530, 'elapsed_seconds', 1600, 'avg_pace_sec_per_km', 300, 'splits', '[300,300,300,300,300]'::jsonb, 'link_event_id', :'race'));
select throws_ok(format($$select public.share_community_time(%L, 10, 'tracked', %L)$$, :'race', :'arun'), '22023', null, 'a 5 km run can''t be shared as a 10K tracked time');
select throws_ok(format($$select public.share_community_time(%L, 21.1, 'typed', null, 6000)$$, :'race'), '22023', null, 'only the race''s distances');
select public.share_community_time(:'race', 5, 'tracked', :'arun') as atime \gset
select is((select (count(*), max(source), max(time_seconds))::text from public.community_board(:'race')), '(1,tracked,1530)', 'tracked time from the linked run');
select is((select name from public.community_board(:'race') where is_mine), 'AnaRuns', 'nickname shown when set (D5)');

-- Ben types in 17:00 for 5K (3:24 /km) -> counted; then a 10K at 2:50 /km -> review (hidden from others).
select tests.authenticate_as(:'ben');
select public.share_community_time(:'race', 5, 'typed', null, 1020);
select public.share_community_time(:'race', 10, 'typed', null, 1700) as btime10 \gset
select is((select status from public.community_board(:'race') where is_mine and distance_km = 10), 'review', 'the runner sees their own time waiting for review');
-- Cat types an impossible 2:20 /km.
select tests.authenticate_as(:'cat');
select public.share_community_time(:'race', 5, 'typed', null, 700);
select is((select status from public.community_board(:'race') where is_mine), 'rejected', 'faster than 2:35 /km: not counted');
select is((select count(*)::int from public.community_board(:'race') where not is_mine), 2, 'others see only counted times (Ana, Ben 5K)');
select ok((select bool_and(status is null) from public.community_board(:'race') where not is_mine), 'other people''s statuses are never shown');

-- Dan didn't check in.
select tests.authenticate_as(:'dan');
select throws_ok(format($$select public.share_community_time(%L, 5, 'typed', null, 1500)$$, :'race'), '42501', null, 'check-in required');
select throws_ok($$select * from public.community_times$$, '42501', null, 'no direct table access');

-- Signed-out visitors never see the board (D4).
select tests.authenticate_anon();
select throws_ok(format($$select * from public.community_board(%L)$$, :'race'), '42501', null, 'signed-out visitors can''t see the board');

-- Review queue: the 10K is waiting.
select tests.authenticate_as(:'admin', 'aal2');
select is((select kind || ':' || source from public.admin_speed_review_queue() where id = :'btime10'), 'time:typed', 'community times join the one review queue');
select public.review_time_speed(:'btime10', true, 'Club coach confirmed');
select tests.authenticate_as(:'dan');
select is((select count(*)::int from public.community_board(:'race')), 3, 'approved: now on the board');

-- Blocks hide both ways.
select tests.authenticate_as(:'ana');
select public.block_user(:'ben');
select is((select count(*)::int from public.community_board(:'race') where user_id = :'ben'), 0, 'a blocked person''s times are hidden');
select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.community_board(:'race') where user_id = :'ana'), 0, 'and the blocker''s are hidden from them');

-- Withdraw; deleting the run withdraws a tracked time.
select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.withdraw_community_time(%L)$$, :'atime'), 'P0002', null, 'can''t withdraw someone else''s time');
select public.withdraw_community_time(:'btime10');
select is((select count(*)::int from public.community_board(:'race') where is_mine), 1, 'withdrawn');
select tests.authenticate_as(:'ana');
select public.delete_run(:'arun');
select is((select count(*)::int from public.community_board(:'race') where is_mine), 0, 'deleting the run withdraws its tracked time');

-- Postponement voids check-ins, and the times shared from them.
select public.share_community_time(:'race', 5, 'typed', null, 1600);
select is(public.export_my_data() -> 'community_times' -> 0 ->> 'source', 'typed', 'community times are in the data export');
select tests.clear_authentication();
update public.events set status = 'postponed', starts_at = now() + interval '7 days' where id = :'race';
select is((select count(*)::int from public.community_times where event_id = :'race'), 0, 'postponing removes the race''s community times with the check-ins');

select ok(exists (select 1 from audit.log where table_name = 'community_times' and reason = 'Club coach confirmed'), 'review decisions are audit-logged');

select * from finish();
rollback;
