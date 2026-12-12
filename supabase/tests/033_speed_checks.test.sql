-- Phase 6.1: speed tiers (3:00 counted / 2:35-3:00 review / faster than 2:35 not counted), review queue, verified runners.
begin;
\ir _helpers.psql
select plan(24);
-- Start from an empty review queue (a local database may hold e2e leftovers; rolled back at the end).
update public.runs set speed_status = 'excluded' where speed_status = 'review';
update public.community_times set speed_status = 'excluded' where speed_status = 'review';

select tests.create_user('admin33@runlime.test') as admin \gset
select tests.create_user('ana33@runlime.test') as ana \gset
select tests.create_user('vic33@runlime.test') as vic \gset
insert into public.user_roles values (:'admin', 'platform_admin');

select gen_random_uuid() as slow \gset
select gen_random_uuid() as fastsplit \gset
select gen_random_uuid() as quick \gset
select gen_random_uuid() as liar \gset
select gen_random_uuid() as vrun \gset

select tests.authenticate_as(:'ana');
-- 5 km in 25:00 (5:00 /km), even splits.
select public.upsert_run(jsonb_build_object('id', :'slow', 'started_at', now() - interval '30 minutes', 'ended_at', now() - interval '5 minutes',
  'distance_m', 5000, 'moving_seconds', 1500, 'elapsed_seconds', 1500, 'avg_pace_sec_per_km', 300, 'splits', '[300,300,300,300,300]'::jsonb));
-- Average 3:10 but one split of 2:50 -> review.
select public.upsert_run(jsonb_build_object('id', :'fastsplit', 'started_at', now() - interval '20 minutes', 'ended_at', now() - interval '4 minutes',
  'distance_m', 5000, 'moving_seconds', 950, 'elapsed_seconds', 950, 'avg_pace_sec_per_km', 190, 'splits', '[200,170,195,195,190]'::jsonb));
-- 2:20 average -> not counted.
select public.upsert_run(jsonb_build_object('id', :'quick', 'started_at', now() - interval '15 minutes', 'ended_at', now() - interval '3 minutes',
  'distance_m', 5000, 'moving_seconds', 700, 'elapsed_seconds', 700, 'avg_pace_sec_per_km', 140, 'splits', '[140,140,140,140,140]'::jsonb));
-- Phone says 5:00 /km, but 5 km in 12:30 is 2:30 /km: the server works the pace out itself.
select public.upsert_run(jsonb_build_object('id', :'liar', 'started_at', now() - interval '14 minutes', 'ended_at', now() - interval '1 minute',
  'distance_m', 5000, 'moving_seconds', 750, 'elapsed_seconds', 750, 'avg_pace_sec_per_km', 300, 'splits', '[300,300,300,300,300]'::jsonb));
select tests.clear_authentication();

select is((select speed_status from public.runs where id = :'slow'), 'counted', '3:00 /km or slower, average and every split: counted');
select is((select speed_status from public.runs where id = :'fastsplit'), 'review', 'one split between 2:35 and 3:00: admin review');
select is((select speed_status from public.runs where id = :'quick'), 'rejected', 'faster than 2:35 /km: not counted');
select is((select speed_status from public.runs where id = :'liar'), 'rejected', 'a wrong average from the phone is caught (pace worked out from distance and time)');
select is((select count(*)::int from public.runs where user_id = :'ana'), 4, 'rejected runs stay in the runner''s own history');

-- Settings drive the thresholds.
update public.app_settings set value = '200' where key = 'speed.accept_pace_sec_per_km';
select tests.authenticate_as(:'ana');
select public.upsert_run(jsonb_build_object('id', :'slow', 'started_at', now() - interval '30 minutes', 'ended_at', now() - interval '5 minutes',
  'distance_m', 5000, 'moving_seconds', 975, 'elapsed_seconds', 975, 'avg_pace_sec_per_km', 195, 'splits', '[195,195,195,195,195]'::jsonb));
select tests.clear_authentication();
select is((select speed_status from public.runs where id = :'slow'), 'review', 're-saving with new numbers re-checks them against the settings');
update public.app_settings set value = '180' where key = 'speed.accept_pace_sec_per_km';
select ok(not exists (select 1 from public.app_settings where key = 'community.pace_limit_sec_per_km'), 'one pace setting for both boards');

-- Queue: admins only, numbers only.
select tests.authenticate_as(:'ana');
select throws_ok($$select * from public.admin_speed_review_queue()$$, '42501', null, 'runners can''t see the queue');
select throws_ok(format($$select public.review_run_speed(%L, true, 'looks fine')$$, :'fastsplit'), '42501', null, 'runners can''t approve their own runs');
select throws_ok($$update public.runs set speed_status = 'approved'$$, '42501', null, 'runners can''t change a run''s status directly');
select tests.authenticate_as(:'admin');
select throws_ok($$select * from public.admin_speed_review_queue()$$, '42501', null, 'admins need MFA (aal2)');
select tests.authenticate_as(:'admin', 'aal2');
select is((select count(*)::int from public.admin_speed_review_queue()), 2, 'the queue lists runs waiting for review');
select is((select splits from public.admin_speed_review_queue() where id = :'fastsplit'), '[200,170,195,195,190]'::jsonb, 'the admin sees the split numbers');
select ok(not exists (select 1 from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name
                      where r.routine_schema = 'public' and r.routine_name = 'admin_speed_review_queue' and p.parameter_name ilike any (array['%route%', '%polyline%', '%lat%', '%lng%', '%device%'])),
          'the queue never returns routes, positions or device details');
select is(public.admin_speed_review_count(), 2, 'overview badge count');

select throws_ok(format($$select public.review_run_speed(%L, true, '')$$, :'fastsplit'), '22023', null, 'a note is required');
select public.review_run_speed(:'fastsplit', true, 'Club 5K, splits consistent');
select public.review_run_speed(:'slow', false, 'GPS jump on km 3');
select throws_ok(format($$select public.review_run_speed(%L, true, 'again')$$, :'quick'), 'P0002', null, 'rejected runs are not reviewable');
select tests.clear_authentication();
select is((select speed_status from public.runs where id = :'fastsplit'), 'approved', 'approved: counts');
select is((select speed_status from public.runs where id = :'slow'), 'excluded', 'excluded: never counts');
select ok(exists (select 1 from audit.log where table_name = 'runs' and after ->> 'id' = :'fastsplit' and reason = 'Club 5K, splits consistent'
                  and after ->> 'speed_status' = 'approved' and after ->> 'route_polyline' is null), 'decisions are audit-logged with the note, never the route');

-- Verified runners skip review only.
select tests.authenticate_as(:'admin', 'aal2');
select throws_ok(format($$select public.set_verified_runner(%L, true, 'ok')$$, :'vic'), '22023', null, 'verifying needs a note');
select public.set_verified_runner(:'vic', true, 'National squad member, confirmed with the club');
select tests.authenticate_as(:'vic');
select ok(public.export_my_data() -> 'verified_runner' ->> 'verified_at' is not null, 'verified-runner status is in the data export');
select public.upsert_run(jsonb_build_object('id', :'vrun', 'started_at', now() - interval '20 minutes', 'ended_at', now() - interval '4 minutes',
  'distance_m', 5000, 'moving_seconds', 850, 'elapsed_seconds', 850, 'avg_pace_sec_per_km', 170, 'splits', '[170,170,170,170,170]'::jsonb));
select public.upsert_run(jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '16 minutes', 'ended_at', now() - interval '2 minutes',
  'distance_m', 5000, 'moving_seconds', 700, 'elapsed_seconds', 700, 'avg_pace_sec_per_km', 140, 'splits', '[140,140,140,140,140]'::jsonb));
select tests.clear_authentication();
select is((select array_agg(speed_status order by avg_pace_sec_per_km desc) from public.runs where user_id = :'vic'), array['counted', 'rejected'],
          'verified: 2:50 counts without review; faster than 2:35 is still not counted');
select ok(exists (select 1 from audit.log where table_name = 'verified_runners' and reason = 'National squad member, confirmed with the club'), 'verification is audit-logged with the note');

select * from finish();
rollback;
