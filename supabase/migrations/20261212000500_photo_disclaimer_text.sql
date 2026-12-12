-- Slice 6.7: the photo upload statement lives in settings (legal text is never hardcoded), and its version matches
-- the draft for legal review (docs/legal/drafts/phase-6/upload-disclaimer.md, upload-2026-12-11-draft1).
-- The app shows these strings above Post, unticked every time; create_photo checks the version.
insert into public.app_settings (key, value, is_public, description) values
  ('photos.disclaimer_text',
   to_jsonb('I took this photo or have the right to share it. Everyone shown has agreed to be shared, and for any child shown, their parent or guardian has agreed. I''m responsible for what I post.'::text),
   true, 'Photos: the statement the runner ticks at every upload (draft for legal review).'),
  ('photos.disclaimer_note',
   to_jsonb('Photos are shared at your own risk: once people have seen a photo, RunLime can''t control copies they make. We remove location and other hidden details before the photo is stored.'::text),
   true, 'Photos: the note shown under the upload statement (draft for legal review).')
on conflict (key) do nothing;

update public.app_settings set value = '"upload-2026-12-11-draft1"'::jsonb where key = 'photos.disclaimer_version';
