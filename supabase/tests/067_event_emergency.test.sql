-- 21-12: optional medical tent and race emergency contact. The event team edits them; everyone else sees them only on
-- race day and only for a race that is on.
begin;
\ir _helpers.psql
select plan(43);

select tests.create_user('org67@runlime.test') as org_user \gset
select tests.create_user('co67@runlime.test') as co \gset
select tests.create_user('other67@runlime.test') as other \gset
select tests.create_user('runner67@runlime.test') as runner \gset
select tests.create_user('admin67@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');
select tests.authenticate_as(:'org_user');
select public.apply_as_organiser('Savannah Six Seven', 'club67@striders.tt', '', '', 'Monthly road races around the Savannah.', false) as org \gset
select tests.authenticate_as(:'other');
select public.apply_as_organiser('Other Six Seven', 'other67@org.tt', '', '', 'Another organiser for the test.', false) as org2 \gset
select tests.authenticate_as(:'admin', 'aal2');
select public.review_organisation(:'org', 'verified');
select public.review_organisation(:'org2', 'verified');
\set ev '{"name":"Tent 5K","starts_at":"2031-06-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.67,"start_lng":-61.51,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'org_user');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('organisation_id', :'org', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
insert into public.event_members (event_id, user_id, invited_by) values (:'race', :'co', :'org_user');

select ok((select relrowsecurity from pg_class where oid = 'public.event_emergency'::regclass), 'row security is on');
select ok(not has_function_privilege('anon', 'public.save_event_emergency(uuid,text,text,text)', 'execute'), 'signed-out visitors cannot save');
select ok(not has_table_privilege('authenticated', 'public.event_emergency', 'insert,update,delete'), 'nobody writes the table directly');

select tests.authenticate_as(:'runner');
select throws_ok(format('select public.save_event_emergency(%L, %L, null, null)', :'race', 'By the finish'), '42501', null, 'a runner cannot edit them');
select tests.authenticate_as(:'other');
select throws_ok(format('select public.save_event_emergency(%L, %L, null, null)', :'race', 'By the finish'), '42501', null, 'another organiser cannot edit them');
select tests.authenticate_as(:'co');
select throws_ok(format('select public.save_event_emergency(%L, %L, null, null)', :'race', 'By the finish'), '42501', null, 'a co-organiser who has not accepted cannot edit them');
select tests.clear_authentication();
update public.event_members set accepted_at = now() where event_id = :'race' and user_id = :'co';

select tests.authenticate_as(:'org_user');
select lives_ok(format('select public.save_event_emergency(%L, %L, %L, %L)', :'race', '  Beside the finish arch ', 'Race doctor', '868 555-0100'), 'the organiser saves them');
select is((select medical_tent || '|' || contact_name || '|' || contact_phone from public.event_emergency where event_id = :'race'), 'Beside the finish arch|Race doctor|868 555-0100', 'and reads them back, trimmed');
select throws_ok(format('select public.save_event_emergency(%L, null, %L, null)', :'race', 'Race doctor'), '22023', 'Add the emergency contact''s phone number', 'a name needs a number');
select throws_ok(format('select public.save_event_emergency(%L, null, null, %L)', :'race', 'call me'), '22023', 'Check the emergency phone number', 'a phone number must be one');
select throws_ok(format('select public.save_event_emergency(%L, %L, null, null)', :'race', repeat('x', 201)), '22023', null, 'a very long tent location is refused');
select throws_ok(format('select public.save_event_emergency(%L, %L, null, null)', gen_random_uuid(), 'By the finish'), '42501', null, 'an unknown race is refused');
select tests.authenticate_as(:'co');
select lives_ok(format('select public.save_event_emergency(%L, %L, %L, %L)', :'race', 'Beside the finish arch', 'Race doctor', '868 555-0100'), 'an accepted co-organiser can edit them');

select tests.authenticate_as(:'runner');
select is((select count(*)::int from public.event_emergency), 0, 'a runner cannot read the table');
select is(public.event_emergency_today(:'race'), null, 'nothing is shown before the race is published');
select tests.clear_authentication();
update public.events set status = 'published', published_at = now() where id = :'race';
select tests.authenticate_as(:'runner');
select is(public.event_emergency_today(:'race'), null, 'nothing is shown before race day');
select tests.clear_authentication();
update public.events set starts_at = now() where id = :'race';
select tests.authenticate_as(:'runner');
select is(public.event_emergency_today(:'race') ->> 'medical_tent', 'Beside the finish arch', 'on race day a runner sees the tent');
select is(public.event_emergency_today(:'race') ->> 'contact_phone', '868 555-0100', 'and the emergency number');
select tests.authenticate_anon();
select is(public.event_emergency_today(:'race') ->> 'contact_name', 'Race doctor', 'the public race page shows it too');
select throws_ok('select * from public.event_emergency', '42501', null, 'signed-out visitors never read the table');
select tests.clear_authentication();
-- FA-14: the end of the window goes with it, so a phone's copy cannot outlive it.
select is((public.event_emergency_today(:'race') ->> 'until')::timestamptz,
  (select greatest(((starts_at at time zone timezone)::date + 1)::timestamp at time zone timezone, starts_at + interval '12 hours') from public.events where id = :'race'),
  'the end of the window comes with the details');
select ok((public.event_emergency_today(:'race') ->> 'until')::timestamptz >= now() + interval '12 hours', 'never before 12 hours after the start');
update public.events set starts_at = now() - interval '11 hours' where id = :'race';
select ok((public.event_emergency_today(:'race') ->> 'until')::timestamptz between now() + interval '1 hour' and now() + interval '24 hours', 'and it moves with the start');
select isnt(public.event_emergency_today(:'race'), null, 'a race that started 11 hours ago still shows it, also after midnight');
update public.events set starts_at = now() - interval '30 hours' where id = :'race';
select is(public.event_emergency_today(:'race'), null, 'the day after, it is gone');
update public.events set starts_at = now(), status = 'cancelled' where id = :'race';
select is(public.event_emergency_today(:'race'), null, 'not for a cancelled race');
update public.events set status = 'postponed' where id = :'race';
select is(public.event_emergency_today(:'race'), null, 'not on the old date of a postponed race');
update public.events set original_starts_at = now() - interval '7 days' where id = :'race';
select isnt(public.event_emergency_today(:'race'), null, 'but on its new date, yes');

-- L-5: deleted 2 days after the race's current date, for a normal, a postponed and a cancelled race.
update public.events set status = 'published', original_starts_at = null, starts_at = now() - interval '47 hours' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 1, 'L-5: kept for 2 days after the race');
update public.events set starts_at = now() - interval '49 hours' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 0, 'L-5: then deleted');
select is(public.purge_event_emergency(), 0, 'L-5: and there is nothing left to delete');
insert into public.event_emergency (event_id, medical_tent, contact_phone) values (:'race', 'Start line', '868 555-0100');
update public.events set status = 'postponed', original_starts_at = now() - interval '9 days', starts_at = now() + interval '5 days' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 1, 'L-5: a race postponed to a new date keeps them');
update public.events set starts_at = now() - interval '49 hours' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 0, 'L-5: until 2 days after that new date');
insert into public.event_emergency (event_id, medical_tent, contact_phone) values (:'race', 'Start line', '868 555-0100');
update public.events set status = 'postponed', original_starts_at = null, starts_at = now() - interval '9 days' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 1, 'L-5: postponed without a new date: kept, there is no date to count from');
update public.events set status = 'cancelled' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 0, 'L-5: cancelled: 2 days after the planned date');
insert into public.event_emergency (event_id, medical_tent, contact_phone) values (:'race', 'Start line', '868 555-0100');
update public.events set status = 'cancelled', starts_at = now() + interval '1 day' where id = :'race';
select public.purge_event_emergency();
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 1, 'L-5: cancelled before its date: not deleted early');
select is((select schedule from cron.job where jobname = 'purge-race-emergency-details'), '13 * * * *', 'L-5: runs by itself every hour');
select ok(not has_function_privilege('authenticated', 'public.purge_event_emergency()', 'execute'), 'L-5: nobody else can start it');
select ok(not has_function_privilege('anon', 'public.purge_event_emergency()', 'execute'), 'L-5: nor a signed-out visitor');
select is(public.setting_int('emergency.race_details_days', 0), 2, 'L-5: 2 days');

select tests.authenticate_as(:'org_user');
select public.save_event_emergency(:'race', '', '  ', null);
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 0, 'empty boxes remove everything');
select public.save_event_emergency(:'race', 'Start line', null, null);
select tests.clear_authentication();
delete from public.profiles where id = :'co';
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 1, 'an editor leaving does not remove the race''s details');
delete from public.events where id = :'race';
select is((select count(*)::int from public.event_emergency where event_id = :'race'), 0, 'deleting the race removes them');

select * from finish();
rollback;
