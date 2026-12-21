-- 21-12: the website always sends runners to the app. One setting switches where someone without the app goes:
-- empty = the "Join the pilot" page; a Play Store link = the store (after launch).
insert into public.app_settings (key, value, is_public, description) values
  ('app.store_url', '""', true, 'RunLime in the Play Store (https://play.google.com/… link). Empty = the website shows the "Join the pilot" page instead.')
on conflict (key) do nothing;
