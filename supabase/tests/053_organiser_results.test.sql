-- Slice 6.21, owner message 2026-12-13-06 §1.4: verified organisers publish official results for their own races;
-- "Official results from [organiser]"; removal of one line on request; "Report a result".
begin;
\ir _helpers.psql
select plan(14);

select tests.create_user('org53@runlime.test') as org_user \gset
select tests.create_user('other53@runlime.test') as other_user \gset
select tests.create_user('admin53@runlime.test') as admin \gset
select tests.create_user('runner53@runlime.test') as runner \gset
insert into public.user_roles values (:'admin', 'platform_admin');

select tests.authenticate_as(:'org_user');
select public.apply_as_organiser('Savannah Striders', 'club@striders.tt', '', '', 'Monthly road races around the Savannah.', false) as org \gset
select tests.authenticate_as(:'other_user');
select public.apply_as_organiser('Other Org', 'other@org.tt', '', '', 'Another organiser for the test.', false) as org2 \gset
select tests.authenticate_as(:'admin', 'aal2');
select public.review_organisation(:'org', 'verified');
select public.review_organisation(:'org2', 'verified');

\set ev '{"name":"Striders 10K","starts_at":"2031-06-01T06:00:00-04:00","venue_name":"Queen''s Park Savannah","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'org_user');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('organisation_id', :'org', 'region_id', tests.area_id('Central')), '[{"km":10,"label":"10K"}]') as race \gset
select tests.clear_authentication();
update public.events set status = 'published' where id = :'race';

\set rows '[{"place":"1","bib":"7","name":"Kai Lewis","category":"M30","distance":"10K","time_s":"2400"},{"place":"2","bib":"8","name":"Ana Ramdeen","category":"F30","distance":"10K","time_s":"2700"}]'

select tests.authenticate_as(:'other_user');
select throws_ok(format($$select public.admin_import_results(%L, %L::jsonb, true)$$, :'race', :'rows'), '42501', null, 'another organiser cannot publish results for this race');
select tests.authenticate_as(:'runner');
select throws_ok(format($$select public.admin_import_results(%L, %L::jsonb, true)$$, :'race', :'rows'), '42501', null, 'a runner cannot publish results');
select tests.authenticate_as(:'org_user');
select throws_ok(format($$select public.admin_import_results(%L, %L::jsonb, false)$$, :'race', :'rows'), '22023', null, 'the organiser must tick that they have the right to publish');
select is(public.admin_import_results(:'race', :'rows'::jsonb, true), 2, 'the race''s verified organiser publishes its results');
select is(public.event_results(:'race') ->> 'from', 'Savannah Striders', 'labelled "Official results from Savannah Striders"');
select is((public.event_results(:'race') ->> 'can_manage')::boolean, true, 'the organiser can manage them');
select tests.clear_authentication();
select is((select uploaded_by_role from public.official_result_sets where event_id = :'race'), 'organiser', 'recorded as an organiser upload');
select is((select reason from audit.log where table_name = 'official_result_sets' and row_id = :'race' order by id desc limit 1),
  'Official results uploaded by the race''s organiser (right to publish confirmed)', 'audited with the reason');

-- Report a result (signed-in runner); not-found refs refused
select tests.authenticate_as(:'runner');
select (public.event_results(:'race') -> 'rows' -> 1 ->> 'id') as ana_row \gset
select is((public.event_results(:'race') ->> 'can_manage')::boolean, false, 'a runner cannot manage results');
select isnt(public.submit_report('other', 'result', null, :'ana_row', 'This is my name, please remove it'), null, 'a runner can report a result line');
select throws_ok($$select public.submit_report('other', 'result', null, '00000000-0000-0000-0000-000000000000', 'x')$$, 'P0002', null, 'an unknown result cannot be reported');
select throws_ok(format($$select public.remove_official_result(%L)$$, :'ana_row'), '42501', null, 'a runner cannot remove a line');

-- Removal on request by the organiser: one line goes, audited on the set without the name
select tests.authenticate_as(:'org_user');
select public.remove_official_result(:'ana_row', 'Runner asked for removal');
select is(jsonb_array_length(public.event_results(:'race') -> 'rows'), 1, 'the line is removed; the rest stay');
select tests.clear_authentication();
select ok(not exists (select 1 from audit.log where (coalesce(before::text, '') || coalesce(after::text, '') || coalesce(reason, '')) like '%Ramdeen%'),
  'the audit log never holds the removed name');

select * from finish();
rollback;
