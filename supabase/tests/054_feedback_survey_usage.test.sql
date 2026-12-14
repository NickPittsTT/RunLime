-- Slice 6.29 (owner message 2026-12-13-07): pilot feedback, pilot survey, aggregated usage counts.
begin;
\ir _helpers.psql
select plan(39);

select tests.create_user('fb54@runlime.test') as runner \gset
select tests.create_user('other54@runlime.test') as other \gset
select tests.create_user('admin54@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');

-- Tables are locked down
select ok((select relrowsecurity from pg_class where oid = 'public.feedback'::regclass), 'feedback has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.surveys'::regclass), 'surveys has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.survey_responses'::regclass), 'survey_responses has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.usage_daily'::regclass), 'usage_daily has RLS');
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'usage_daily'
                       and column_name ~ '(user|device|session|ip|lat|lng|location)'), 'usage_daily has no person, device or location column');
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback'
                       and column_name ~ '^(lat|lng|latitude|longitude|location|ip|ip_address)$'), 'feedback stores no location');

-- Feedback: send, own rows only, limits
select tests.authenticate_as(:'runner');
select (public.submit_feedback('bug', 'The map froze on the race page', 'race/[id]', '1.0.0', 'android', 'Redmi Note 13', true)) as fb \gset
select is(:'fb'::jsonb ->> 'path', :'runner' || '/' || (:'fb'::jsonb ->> 'id') || '.jpg', 'a screenshot path is reserved under the sender''s folder');
select is((select screen from public.feedback where id = (:'fb'::jsonb ->> 'id')::uuid), 'race/[id]', 'the screen pattern is kept');
select is((select count(*)::int from public.feedback), 1, 'the sender sees their feedback');
select public.submit_feedback('idea', 'Please add a dark map style', 'race/123e4567-e89b-12d3-a456-426614174000?x=1') as fb2 \gset
select is((select screen from public.feedback where id = (:'fb2'::jsonb ->> 'id')::uuid), null, 'a screen name that is not a plain pattern is dropped');
select throws_ok($$select public.submit_feedback('rant', 'Something long enough')$$, '22023', null, 'unknown category refused');
select throws_ok($$select public.submit_feedback('bug', 'hm')$$, '22023', null, 'too-short message refused');
select public.drop_feedback_screenshot((:'fb2'::jsonb ->> 'id')::uuid);
select is((select count(*)::int from public.my_feedback_screenshots()), 1, 'my_feedback_screenshots lists the stored screenshot');

select tests.authenticate_as(:'other');
select is((select count(*)::int from public.feedback), 0, 'another person cannot read someone''s feedback');
select public.drop_feedback_screenshot((:'fb'::jsonb ->> 'id')::uuid);
select tests.clear_authentication();
select isnt((select screenshot_path from public.feedback where id = (:'fb'::jsonb ->> 'id')::uuid), null, 'another person cannot drop someone''s screenshot');

update public.app_settings set value = '2' where key = 'feedback.daily_limit';
select tests.authenticate_as(:'runner');
select throws_ok($$select public.submit_feedback('praise', 'Lovely app, thank you')$$, '54000', null, 'the daily limit applies');
select throws_ok($$select public.admin_feedback('open')$$, '42501', null, 'a runner cannot read the admin feedback list');
select throws_ok($$select public.admin_usage(28)$$, '42501', null, 'a runner cannot read usage counts');

-- Admins (MFA) read and close
select tests.authenticate_as(:'admin', 'aal1');
select throws_ok($$select public.admin_feedback_open_count()$$, '42501', null, 'admin without MFA refused');
select tests.authenticate_as(:'admin', 'aal2');
select ok(public.admin_feedback_open_count() >= 2, 'admin sees the open count');
select is((select display_name from public.admin_feedback('open') where id = (:'fb'::jsonb ->> 'id')::uuid), 'fb54', 'admin sees the sender''s display name');
select lives_ok(format($$select public.admin_close_feedback(%L, 'Fixed in the next build')$$, :'fb'::jsonb ->> 'id'), 'admin closes feedback');
select tests.clear_authentication();
select is((select reason is null from audit.log where table_name = 'feedback' order by id desc limit 1), true, 'closing is audited');

-- Retention: expired rows with a screenshot are listed for the Edge Function; rows without go by cron
update public.feedback set closed_at = now() - interval '13 months' where id = (:'fb'::jsonb ->> 'id')::uuid;
update public.feedback set status = 'closed', closed_at = now() - interval '13 months' where id = (:'fb2'::jsonb ->> 'id')::uuid;
select is(public.purge_closed_feedback(), 1, 'nightly purge removes expired feedback without a screenshot');
select tests.authenticate_as(:'admin', 'aal2');
select is((select count(*)::int from public.admin_expired_feedback_screenshots()), 1, 'expired feedback with a screenshot is handed to the Edge Function');
select is(public.admin_delete_feedback(array[(:'fb'::jsonb ->> 'id')::uuid]), 1, 'then deleted after the file is gone');

-- Survey: the seeded draft is not open; admins schedule; answered once; answers checked
select is((select count(*)::int from public.admin_surveys() where title = 'RunLime pilot survey' and opens_at is null), 1, 'the proposed pilot survey is a draft');
select (select id from public.admin_surveys() where title = 'RunLime pilot survey') as survey \gset
select tests.authenticate_as(:'runner');
select is((select count(*)::int from public.my_open_survey()), 0, 'a draft survey is not offered');
select tests.authenticate_as(:'admin', 'aal2');
select public.admin_save_survey(:'survey', 'RunLime pilot survey', null,
  (select questions from public.admin_surveys() where id = :'survey'), now() - interval '1 hour', now() + interval '7 days');
select tests.authenticate_as(:'runner');
select is((select count(*)::int from public.my_open_survey()), 1, 'an open survey is offered');
select throws_ok(format($$select public.submit_survey_response(%L, '{"ease": "Brilliant"}')$$, :'survey'), '22023', null, 'an answer outside the options is refused');
select public.submit_survey_response(:'survey', '{"ease": "Easy", "used": ["Run tracker", "Chat"], "fix_first": "  Faster maps  ", "unknown": "x"}');
select is((select answers from public.survey_responses), '{"ease": "Easy", "used": ["Run tracker", "Chat"], "fix_first": "Faster maps"}'::jsonb,
  'answers are cleaned and unknown keys dropped');
select throws_ok(format($$select public.submit_survey_response(%L, '{}')$$, :'survey'), '23505', null, 'a survey is answered once');
select is((public.export_my_data() -> 'survey_answers' -> 0 ->> 'survey'), 'RunLime pilot survey', 'survey answers are in the data download');
select is(jsonb_array_length(public.export_my_data() -> 'feedback_sent'), 0, 'deleted feedback is no longer in the download');

select tests.authenticate_as(:'admin', 'aal2');
select ok(not (select answers::text from public.admin_survey_responses(:'survey') limit 1) ~ :'runner', 'results carry answers only, no ids');
select is(public.admin_anonymise_survey(:'survey'), 1, 'answers are unlinked from accounts after the review');

-- Usage: aggregated, capped, no identity; anon refused
select tests.authenticate_as(:'runner');
select is(public.record_usage('{"screen:race/[id]": 3, "run.start.walk": 9999, "Bad Key": 1, "photo.post": "x"}'), 2, 'only valid feature keys are counted');
select tests.clear_authentication();
select is((select count from public.usage_daily where feature = 'run.start.walk'), 500::bigint, 'one upload is capped per feature');
select tests.authenticate_anon();
select throws_ok($$select public.record_usage('{"a": 1}')$$, '42501', null, 'anon cannot send usage counts');

select * from finish();
rollback;
