-- Slice 6.0: pilot notice (decision D11: Claude drafts, the owner approves the text before the pilot).
-- While pilot.enabled is on, every signed-in runner must tick the notice once per version before using the app;
-- the tick is recorded as consent kind pilot_terms with the notice version. Off by default.
-- Text lives in settings (legal text is never hardcoded). Draft wording: docs/legal/drafts/phase-6/pilot-notice.md.
insert into public.app_settings (key, value, is_public, description) values
  ('pilot.enabled', 'false', true, 'Pilot: when true, runners must accept the pilot notice (pilot.notice) before using the app.'),
  ('pilot.notice_version', '"pilot-2026-12-11-draft1"', true, 'Pilot notice version recorded with each acceptance. Change it when the text changes: everyone is asked again.'),
  ('pilot.notice', jsonb_build_object(
     'title', 'You''re testing RunLime',
     'intro', 'Thanks for helping us test RunLime at a real race. Before you start:',
     'points', jsonb_build_array(
       'This is a test version. Some things may not work, and features may change or disappear.',
       'The legal documents are drafts. Our Terms, Privacy Policy and other documents have not been reviewed by a lawyer yet. You take part on the basis of these drafts.',
       'Your data may be deleted when the test ends. That includes runs, photos, comments and times. We''ll tell you before we delete anything, so you can download your data first (Menu → Your data).',
       'Adults only. You must be 18 or older. Children can come to races with an adult, but can''t have an account.',
       'Tell us what you think. Use Help & legal → Contact support in the app.'),
     'tick', 'I understand this is a test under draft terms and agree to take part.'),
   true, 'Pilot notice text (DRAFT until the owner approves it, D11): title, intro, points, tick-box wording.')
on conflict (key) do nothing;

-- What the app needs: whether this person must still accept, and the text to show.
create function public.pilot_notice() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_on boolean := coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'pilot.enabled'), false);
  v_version text := (select value #>> '{}' from public.app_settings where key = 'pilot.notice_version');
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not v_on or v_version is null then
    return jsonb_build_object('required', false);
  end if;
  return jsonb_build_object(
    'required', not exists (select 1 from public.consents c where c.user_id = auth.uid() and c.kind = 'pilot_terms'
                              and c.version = v_version and c.revoked_at is null),
    'version', v_version,
    'notice', (select value from public.app_settings where key = 'pilot.notice'));
end $$;
revoke execute on function public.pilot_notice() from public, anon;
grant execute on function public.pilot_notice() to authenticated;

-- Record the tick. The version must be the current one, so nobody accepts text they weren't shown.
create function public.accept_pilot_notice(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_version text := (select value #>> '{}' from public.app_settings where key = 'pilot.notice_version');
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_version is distinct from v_version then
    raise exception 'The pilot notice has changed. Please read it again.' using errcode = '22023';
  end if;
  if exists (select 1 from public.consents c where c.user_id = auth.uid() and c.kind = 'pilot_terms' and c.version = v_version and c.revoked_at is null) then
    return;
  end if;
  insert into public.consents (user_id, kind, version) values (auth.uid(), 'pilot_terms', v_version);
end $$;
revoke execute on function public.accept_pilot_notice(text) from public, anon;
grant execute on function public.accept_pilot_notice(text) to authenticated;
