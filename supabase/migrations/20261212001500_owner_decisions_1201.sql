-- Owner message 2026-12-12-01.
-- 2. Pilot notice approved as drafted: new version name (the text is unchanged, so nobody who accepted the draft on a
--    test device needs telling; a new version asks everyone once, which is right for the real pilot).
update public.app_settings set value = '"pilot-2026-12-12-v1"',
       description = 'Pilot notice version recorded with each acceptance (approved by the owner 2026-12-12). Change it when the text changes: everyone is asked again.'
 where key = 'pilot.notice_version' and value #>> '{}' = 'pilot-2026-12-11-draft1';

-- 3. Support messages: kept 12 months after they are closed (setting), then deleted every day. Open messages are kept
--    until closed; all of a person's messages go with their account.
insert into public.app_settings (key, value, is_public, description) values
  ('support.retention_months', '12', false, 'Closed support messages are deleted this many months after they were closed (owner 2026-12-12).')
on conflict (key) do nothing;

create function public.purge_closed_support_requests() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  perform set_config('runlime.audit_reason', 'retention: closed support message older than support.retention_months', true);
  delete from public.support_requests
   where status = 'closed' and closed_at < now() - make_interval(months => public.setting_int('support.retention_months', 12));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.purge_closed_support_requests() from public, anon, authenticated;
select cron.schedule('purge-closed-support', '29 4 * * *', $$select public.purge_closed_support_requests()$$);

-- 5e. Blocked-words filter on captions and comments (owner: yes). Whole words and phrases only, so "class" never
--     matches "ass". Starter list of common English profanity; admins add local words and hate terms in Settings
--     (moderation.blocked_words, a JSON list). Only filled if the list is still empty.
create or replace function public.has_blocked_words(p_text text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements_text(coalesce((select value from public.app_settings where key = 'moderation.blocked_words'), '[]'::jsonb)) w
     where char_length(btrim(w)) > 0
       and lower(coalesce(p_text, '')) ~ ('(^|[^[:alnum:]])' || regexp_replace(lower(btrim(w)), '([^[:alnum:][:space:]])', '\\\1', 'g') || '($|[^[:alnum:]])'))
$$;
revoke execute on function public.has_blocked_words(text) from public, anon, authenticated;

update public.app_settings
   set value = '["fuck", "fucking", "fucker", "motherfucker", "shit", "bullshit", "cunt", "bitch", "bastard", "asshole", "dickhead", "wanker", "whore", "slut", "porn", "nude", "nudes"]'::jsonb,
       description = 'Captions and comments containing any of these whole words or phrases (case-insensitive) are refused. A JSON list; admins add local words and hate terms here (owner 2026-12-12: filter on).'
 where key = 'moderation.blocked_words' and value = '[]'::jsonb;
