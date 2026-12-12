-- Slice 6.0: pilot notice. Off by default; when on, each runner accepts the current version once (consent pilot_terms).
begin;
\ir _helpers.psql
select plan(11);

select tests.create_user('ana36@runlime.test') as ana \gset

select tests.authenticate_anon();
select throws_ok($$select public.pilot_notice()$$, '42501', null, 'signed-out people can''t call it');

select tests.authenticate_as(:'ana');
select is(public.pilot_notice() ->> 'required', 'false', 'off by default: nobody is asked');
select tests.clear_authentication();
select ok((select is_public from public.app_settings where key = 'pilot.notice'), 'the notice text is a public setting');

update public.app_settings set value = 'true' where key = 'pilot.enabled';
select tests.authenticate_as(:'ana');
select is(public.pilot_notice() ->> 'required', 'true', 'pilot on: the runner must accept');
select is(public.pilot_notice() -> 'notice' ->> 'tick', 'I understand this is a test under draft terms and agree to take part.', 'the text comes from settings');
select throws_ok($$select public.accept_pilot_notice('old-version')$$, '22023', null, 'an old version can''t be accepted');
select public.accept_pilot_notice(public.pilot_notice() ->> 'version');
select public.accept_pilot_notice(public.pilot_notice() ->> 'version');
select is((select count(*)::int from public.consents where user_id = :'ana' and kind = 'pilot_terms'), 1, 'recorded once as pilot_terms with the version');
select is(public.pilot_notice() ->> 'required', 'false', 'accepted: not asked again');
select is(jsonb_array_length(public.export_my_data() -> 'consents'), (select count(*)::int from public.consents where user_id = :'ana'), 'the acceptance is in the data export');

select tests.clear_authentication();
update public.app_settings set value = '"pilot-new-text"' where key = 'pilot.notice_version';
select tests.authenticate_as(:'ana');
select is(public.pilot_notice() ->> 'required', 'true', 'a new version asks everyone again');
select tests.clear_authentication();
delete from public.profiles where id = :'ana';
select is((select count(*)::int from public.consents where user_id = :'ana'), 0, 'account deletion removes the acceptance');

select * from finish();
rollback;
