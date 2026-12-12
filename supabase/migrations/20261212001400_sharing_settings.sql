-- Slice 6.5 + message -04: sharing through the phone's share sheet, and "Follow RunLime" links.
-- Share text: race name, date, hashtag and the race page link. Never a route, map, location or another runner's data.
-- Follow links are hidden while empty; the owner creates the accounts (docs/operations/SOCIAL-MEDIA.md).
insert into public.app_settings (key, value, is_public, description) values
  ('share.hashtag', '"#RunLimeTT"', true, 'Hashtag added to shared race pages, finisher cards and photos.'),
  ('social.link_instagram', '""', true, 'RunLime''s Instagram page (https link). Empty = not shown.'),
  ('social.link_facebook', '""', true, 'RunLime''s Facebook page (https link). Empty = not shown.'),
  ('social.link_x', '""', true, 'RunLime''s X page (https link). Empty = not shown.'),
  ('social.link_tiktok', '""', true, 'RunLime''s TikTok page (https link). Empty = not shown.')
on conflict (key) do nothing;
