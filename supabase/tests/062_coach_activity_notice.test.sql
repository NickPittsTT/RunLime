-- Phase 7 Coach v1 (map C-22): Coach on for the pilot (Premium after it); activity notice ticked once per version by
-- every account (consent activity_terms). No Coach data is stored on the server.
begin;
\ir _helpers.psql
select no_plan();

select tests.create_user('bea62@runlime.test') as bea \gset

select is((select value from public.app_settings where key = 'coach.enabled'), 'true'::jsonb, 'Coach is on for the pilot');
select ok((select is_public from public.app_settings where key = 'coach.enabled'), 'the Coach switch is a public setting');
select is((select value from public.app_settings where key = 'premium.features.coach'), '"premium"'::jsonb, 'Coach is a Premium feature after the pilot');
select ok((select is_public from public.app_settings where key = 'activity.notice'), 'the notice text is a public setting');

select tests.authenticate_as(:'bea');
select ok(public.feature_open('coach'), 'pilot: Coach is open to everyone (Premium is off)');
select ok(public.has_feature('coach'), 'has_feature knows Coach');

select tests.authenticate_anon();
select throws_ok($$select public.activity_notice()$$, '42501', null, 'signed-out people cannot call it');
select throws_ok($$select public.accept_activity_notice('x')$$, '42501', null, 'signed-out people cannot accept');

select tests.authenticate_as(:'bea');
select is(public.activity_notice() ->> 'required', 'true', 'an existing account must tick the notice once');
select is(public.activity_notice() -> 'notice' ->> 'tick',
  'I understand RunLime''s training plans, Coach and activity features are general suggestions, not medical advice, and I take part at my own risk',
  'the tick text comes from settings and matches the owner''s wording');
select throws_ok($$select public.accept_activity_notice('old-version')$$, '22023', null, 'an old version cannot be accepted');
select throws_ok($$select public.accept_activity_notice(null)$$, '22023', null, 'no version cannot be accepted');
select public.accept_activity_notice(public.activity_notice() ->> 'version');
select public.accept_activity_notice(public.activity_notice() ->> 'version');
select is((select count(*)::int from public.consents where user_id = :'bea' and kind = 'activity_terms'), 1, 'recorded once as activity_terms');
select is((select version from public.consents where user_id = :'bea' and kind = 'activity_terms'), 'activity-2026-12-21-draft1', 'with the notice version');
select is(public.activity_notice() ->> 'required', 'false', 'accepted: not asked again');
select throws_ok($$insert into public.consents(user_id, kind, version) values (auth.uid(), 'activity_terms', 'v')$$, '42501', null,
  'consents cannot be written directly');
select ok(public.export_my_data() -> 'consents' @> '[{"kind":"activity_terms"}]'::jsonb, 'the acceptance is in the data export');

select tests.clear_authentication();
update public.app_settings set value = '"activity-new-text"' where key = 'activity.notice_version';
select tests.authenticate_as(:'bea');
select is(public.activity_notice() ->> 'required', 'true', 'a new version asks everyone again');

select tests.clear_authentication();
-- profiles.weight_kg is a Phase 1 column (health-consent gated) that the app never writes; Coach never uses it.
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public'
  and (column_name ~ '(coach|readiness|height_cm|body_height|goal_weight)' or (column_name ~ 'weight' and not (table_name = 'profiles' and column_name = 'weight_kg')))),
  'no server column holds Coach answers, weight, height or readiness data');
delete from public.profiles where id = :'bea';
select is((select count(*)::int from public.consents where user_id = :'bea'), 0, 'account deletion removes the acceptance');

select * from finish();
rollback;
