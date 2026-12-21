-- Phase 7 Coach v1 (owner message 2026-12-21-06 §5 and §7, map C-22).
-- 1. Personal Coach is ON for the pilot; after the pilot it is a Premium feature ("Premium (free during the pilot)").
--    Coach data (answers, weight, height, check-ins) never reaches the server: nothing here stores any of it.
-- 2. Activity notice: every account (new at sign-up, existing once on next app open) ticks
--    "I understand RunLime's training plans, Coach and activity features are general suggestions, not medical
--    advice, and I take part at my own risk" (linked to the Terms). Recorded as consent kind activity_terms with the
--    notice version. Text lives in settings (legal text is never hardcoded); DRAFT until counsel reviews it.
insert into public.app_settings (key, value, is_public, description) values
  ('coach.enabled', 'true', true, 'Personal Coach on or off for everyone (owner 2026-12-21-06: ON for the pilot). Coach data stays on the phone.'),
  ('premium.features.coach', '"premium"', true, 'Feature access after the pilot (free or premium): coach'),
  ('activity.notice_version', '"activity-2026-12-21-draft1"', true,
   'Activity notice version recorded with each acceptance. Change it when the text changes: everyone is asked again.'),
  ('activity.notice', jsonb_build_object(
     'title', 'Training plans and Coach',
     'body', 'RunLime is not a doctor or medical service. Training plans, Coach, step goals and other activity features are general suggestions based on public fitness guidance and the answers you give. Check with a doctor before starting, especially if you have a health condition, are pregnant, or have not been active for a long time. Stop and seek medical help if you feel pain, dizziness, chest discomfort or shortness of breath.',
     'tick', 'I understand RunLime''s training plans, Coach and activity features are general suggestions, not medical advice, and I take part at my own risk'),
   true, 'Activity notice text (DRAFT for counsel review, 2026-12-21-06 §5): title, body, tick-box wording. Linked to the Terms.')
on conflict (key) do nothing;

-- Whether this person must still tick the activity notice, and the text to show.
create function public.activity_notice() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_version text := (select value #>> '{}' from public.app_settings where key = 'activity.notice_version');
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if v_version is null then
    return jsonb_build_object('required', false);
  end if;
  return jsonb_build_object(
    'required', not exists (select 1 from public.consents c where c.user_id = auth.uid() and c.kind = 'activity_terms'
                              and c.version = v_version and c.revoked_at is null),
    'version', v_version,
    'notice', (select value from public.app_settings where key = 'activity.notice'));
end $$;
revoke execute on function public.activity_notice() from public, anon;
grant execute on function public.activity_notice() to authenticated;

-- Record the tick. Only the current version, so nobody accepts text they were not shown.
create function public.accept_activity_notice(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_version text := (select value #>> '{}' from public.app_settings where key = 'activity.notice_version');
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_version is distinct from v_version then
    raise exception 'The notice has changed. Please read it again.' using errcode = '22023';
  end if;
  if exists (select 1 from public.consents c where c.user_id = auth.uid() and c.kind = 'activity_terms'
             and c.version = v_version and c.revoked_at is null) then
    return;
  end if;
  insert into public.consents (user_id, kind, version) values (auth.uid(), 'activity_terms', v_version);
end $$;
revoke execute on function public.accept_activity_notice(text) from public, anon;
grant execute on function public.accept_activity_notice(text) to authenticated;
