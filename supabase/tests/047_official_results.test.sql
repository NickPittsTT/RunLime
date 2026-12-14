-- Owner message 2026-12-12-04, slice 6.21: official results import (admin, organiser permission), public list, opt-in "This is me".
begin;
\ir _helpers.psql
select plan(16);

select tests.create_user('admin47@runlime.test') as admin \gset
select tests.create_user('ana47@runlime.test') as ana \gset
select tests.create_user('ben47@runlime.test') as ben \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Results 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Results Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset

\set rows '[{"place":"1","bib":"101","name":"Kai Lewis","category":"M30","distance":"5K","time_s":"1080"},{"place":"2","bib":"102","name":"Ana Ramdeen","category":"F30","distance":"5K","time_s":"1500"},{"place":"","bib":"","name":"Late Finisher","category":"","distance":"","time_s":""}]'

select ok((select relrowsecurity from pg_class where oid = 'public.official_results'::regclass)
      and (select relrowsecurity from pg_class where oid = 'public.official_result_sets'::regclass), 'RLS on both tables');
select throws_ok(format($$select public.admin_import_results(%L, %L::jsonb, false)$$, :'race', :'rows'), '22023', null, 'no upload without the organiser''s permission ticked');
select is(public.admin_import_results(:'race', :'rows'::jsonb, true, 'Official sheet from the organiser'), 3, 'admin uploads 3 results');
select tests.clear_authentication();
select is((select count(*)::int from audit.log where table_name = 'official_result_sets' and row_id = :'race'), 1, 'the upload is audited');
select is((select reason from audit.log where table_name = 'official_result_sets' and row_id = :'race' order by id desc limit 1), 'Official results uploaded by an admin (organiser permission recorded)', 'with the reason');

-- Not before publication; then public (signed out too)
select is(public.event_results(:'race'), null, 'a race that is not listed shows no results');
update public.events set status = 'published' where id = :'race';
set local role anon;
select is(jsonb_array_length(public.event_results(:'race') -> 'rows'), 3, 'listed race: anyone can read the official results');
select is(public.event_results(:'race') -> 'rows' -> 0 ->> 'name', 'Kai Lewis', 'in finishing order');
select throws_ok($$select * from public.official_results$$, '42501', null, 'no direct table access');
reset role;

-- Opt-in matching
select tests.authenticate_as(:'ana');
select (public.event_results(:'race') -> 'rows' -> 1 ->> 'id') as ana_row \gset
select (public.event_results(:'race') -> 'rows' -> 0 ->> 'id') as kai_row \gset
select is((public.event_results(:'race') -> 'rows' -> 1 ->> 'is_me')::boolean, false, 'nothing is matched until the runner says so');
select public.claim_result(:'ana_row', true);
select is((public.event_results(:'race') -> 'rows' -> 1 ->> 'is_me')::boolean, true, '"This is me" links the line to Ana');
select public.claim_result(:'kai_row', true);
select is(jsonb_array_length(public.export_my_data() -> 'official_results_claimed'), 1, 'claims are in the data export');
select tests.clear_authentication();
select is((select count(*)::int from public.official_results where claimed_by = :'ana'), 1, 'one line per race: claiming another moves the claim');

select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.claim_result(%L, true)$$, :'kai_row'), '23505', null, 'a line someone else claimed cannot be taken');
select ok(not (public.event_results(:'race')::text like '%' || :'ana' || '%'), 'the results never show which account claimed a line');

select tests.authenticate_as(:'ana');
select public.claim_result(:'kai_row', false);
select tests.clear_authentication();
select is((select count(*)::int from public.official_results where claimed_by = :'ana'), 0, 'undo removes the match');

select * from finish();
rollback;
