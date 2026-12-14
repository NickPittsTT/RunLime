-- Owner, 14 Dec 2026 (answer to the 14 Dec report): the voice coach's motivation lines stay a draft and are not used
-- until the owner approves them (docs/phase-6/VOICE-LINES.md). The app hides "Updates + motivation" and speaks
-- "Updates only" while this is false. Switching it on needs no new APK.
insert into public.app_settings (key, value, is_public, description) values
  ('voice.motivation_lines_approved', 'false', true,
   'Voice coach: true only after the owner approves the motivation lines in docs/phase-6/VOICE-LINES.md. While false, the app offers Off and Updates only.')
on conflict (key) do nothing;
