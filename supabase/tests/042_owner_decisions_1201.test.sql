-- Owner message 2026-12-12-01: pilot notice approved; support messages kept 12 months after closing; whole-word
-- blocked-words filter with a starter list; the daily photo purge job (off until configured); race dates on photos.
begin;
\ir _helpers.psql
select plan(16);

select is((select value #>> '{}' from public.app_settings where key = 'pilot.notice_version'), 'pilot-2026-12-12-v1', 'pilot notice: approved version');

-- Support retention
select tests.create_user('ana42@runlime.test') as ana \gset
select is((select value::int from public.app_settings where key = 'support.retention_months'), 12, 'support: kept 12 months after closing (setting)');
insert into public.support_requests (user_id, topic, message, status, closed_at) values
  (:'ana', 'feedback', 'closed long ago', 'closed', now() - interval '13 months'),
  (:'ana', 'feedback', 'closed recently', 'closed', now() - interval '11 months'),
  (:'ana', 'problem', 'still open, old', 'open', null);
update public.support_requests set created_at = now() - interval '14 months' where message = 'still open, old';
select is(public.purge_closed_support_requests(), 1, 'support: one message past retention deleted');
select is((select array_agg(message order by message) from public.support_requests where user_id = :'ana'), array['closed recently', 'still open, old'], 'support: recent closed and open messages kept');
select ok(exists (select 1 from cron.job where jobname = 'purge-closed-support'), 'support: daily deletion job scheduled');
select tests.authenticate_as(:'ana');
select throws_ok($$select public.purge_closed_support_requests()$$, '42501', null, 'support: runners can''t run the deletion');
select tests.clear_authentication();

-- Blocked words: whole words and phrases, case-insensitive, regex characters taken literally
select ok(jsonb_array_length((select value from public.app_settings where key = 'moderation.blocked_words')) > 0, 'words: starter list set');
select ok(public.has_blocked_words('What a SHIT day'), 'words: a listed word is caught, any case');
select ok(not public.has_blocked_words('A classic finish, great pass'), 'words: no match inside other words (class, pass)');
select ok(not public.has_blocked_words('Shitake soup after the race'), 'words: no match on a longer word');
update public.app_settings set value = '["a.b", "bad phrase"]' where key = 'moderation.blocked_words';
select ok(not public.has_blocked_words('axb'), 'words: a dot in the list is a dot, not "any character"');
select ok(public.has_blocked_words('that was a bad phrase!'), 'words: phrases are caught');

-- Photo purge job: service role sets it up; nothing happens without config
select ok(exists (select 1 from cron.job where jobname = 'photo-purge'), 'purge: daily job scheduled');
select is(public.dispatch_photo_purge(), false, 'purge: does nothing with no expired photos or no config');
select tests.authenticate_as(:'ana');
select throws_ok($$select public.set_photo_purge_config('https://x.example/functions/v1/photos', repeat('a', 40))$$, '42501', null, 'purge: only the service role can configure it');
select tests.clear_authentication();

-- Race dates on photo cards
select ok(pg_get_functiondef('public.photo_card(public.photos)'::regprocedure) like '%event_starts_at%event_timezone%', 'photos: cards carry the race date and time zone');

select * from finish();
rollback;
