-- Phase 6.7: photos, Instagram-style (owner messages 2026-12-11-02 §2, amended by -03 §1).
-- Post-moderation: photos and comments appear at once (no admin pre-approval). A disclaimer is ticked at every
-- upload (version stored on the photo). Report + block on every photo and comment; "This is a photo of me" and
-- "A child is identifiable in this photo" hide the photo at once until an admin reviews it, with urgent alerts.
-- Files: private "photos" bucket, <owner>/<photo id>.jpg + _t.jpg (thumbnail), written only by the photos Edge
-- Function (metadata stripped there and on the phone), read through short-lived signed links.
-- Visibility follows the profile-photo rule (can_view_avatar): the owner, admins, approved followers, everyone
-- signed in for a Public account; never across a block; a hidden photo only to its owner and admins.

insert into public.app_settings (key, value, is_public, description) values
  ('photos.per_person', '30', true, 'Photos: most photos one person can have at a time.'),
  ('photos.per_runner_per_race', '5', true, 'Photos: most photos one runner can post to a race gallery.'),
  ('photos.uploads_per_hour', '20', false, 'Photos: uploads per person per hour (abuse protection).'),
  ('photos.retention_months', '12', true, 'Photos: deleted this many months after upload.'),
  ('photos.caption_max', '300', true, 'Photos: longest caption, in characters.'),
  ('photos.max_px', '1600', true, 'Photos: longest side after resizing on the phone, in pixels (thumbnail 400).'),
  ('photos.quality', '0.8', true, 'Photos: JPEG quality used on the phone (0 to 1).'),
  ('photos.disclaimer_version', '"2026-12-11-draft"', true, 'Photos: version of the upload disclaimer the runner must tick at every upload.'),
  ('photos.required_terms_version', 'null', true, 'Photos: Terms version a person must have accepted before posting photos or comments (null = no extra Terms needed yet).'),
  ('comments.max_length', '500', true, 'Comments: longest comment, in characters.'),
  ('comments.per_hour', '30', false, 'Comments: comments per person per hour (abuse protection).'),
  ('moderation.blocked_words', '[]', false, 'Captions and comments containing any of these words or phrases (case-insensitive) are refused. Empty list = no word filter. Owner decision pending (Apple 1.2 "filtering").')
on conflict (key) do nothing;

alter table public.notification_settings
  add column photo_comments boolean not null default true,
  add column photo_likes boolean not null default true;

create or replace function public.notify(p_user uuid, p_kind public.notification_kind, p_title text, p_body text, p_data jsonb default '{}'::jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_s public.notification_settings; v_wanted boolean := true;
begin
  if p_user is null then
    return;
  end if;
  select * into v_s from public.notification_settings where user_id = p_user;
  if found then
    v_wanted := case
      when p_kind in ('follow_request', 'new_follower', 'follow_accepted') then v_s.follows
      when p_kind in ('club_join_request', 'club_approved', 'club_request_reviewed') then v_s.clubs
      when p_kind in ('race_postponed', 'race_cancelled', 'race_back_on') then v_s.race_changes
      when p_kind = 'race_reminder' then v_s.reminders
      when p_kind = 'organiser_message' then v_s.organiser_messages
      when p_kind = 'photo_comment' then v_s.photo_comments
      when p_kind = 'photo_likes' then v_s.photo_likes
      else true end;
  end if;
  if not v_wanted then
    return;
  end if;
  insert into public.notifications (user_id, kind, title, body, data) values (p_user, p_kind, left(p_title, 140), left(coalesce(p_body, ''), 600), coalesce(p_data, '{}'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  path text not null unique check (char_length(path) <= 200),
  thumb_path text not null unique check (char_length(thumb_path) <= 200),
  width integer not null check (width between 64 and 4096),
  height integer not null check (height between 64 and 4096),
  caption text check (caption is null or char_length(caption) <= 1000),
  comments_enabled boolean not null default true,
  disclaimer_version text not null check (char_length(disclaimer_version) <= 40),
  disclaimer_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index photos_user_created on public.photos (user_id, created_at desc);
create index photos_event_created on public.photos (event_id, created_at desc) where event_id is not null;
alter table public.photos enable row level security;

create table public.photo_likes (
  photo_id uuid not null references public.photos (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  summarised_at timestamptz,
  primary key (photo_id, user_id)
);
create index photo_likes_unsummarised on public.photo_likes (photo_id) where summarised_at is null;
alter table public.photo_likes enable row level security;

create table public.photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index photo_comments_photo on public.photo_comments (photo_id, created_at);
alter table public.photo_comments enable row level security;
-- No direct access to any of the three tables: everything goes through the functions below.

-- Admin hides, unhides and removals are audited (uploads and the owner's own deletions are not admin actions).
create trigger audit_photos_moderation after update of hidden_at on public.photos
  for each row when (old.hidden_at is distinct from new.hidden_at)
  execute function audit.capture('id', 'id,event_id,hidden_at,hidden_reason,created_at', 'user_id');

-- ---------------------------------------------------------------------------
-- Visibility
-- ---------------------------------------------------------------------------
create function public.can_view_photo(p_photo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when auth.uid() is null then false
      when p.user_id = auth.uid() or public.is_admin() then true
      when p.hidden_at is not null then false
      else public.can_view_avatar(p.user_id)
    end
    from public.photos p where p.id = p_photo), false)
$$;
revoke execute on function public.can_view_photo(uuid) from public, anon;
grant execute on function public.can_view_photo(uuid) to authenticated;

create function public.can_view_photo_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select public.can_view_photo(p.id) from public.photos p where p.path = p_name or p.thumb_path = p_name limit 1), false)
$$;
revoke execute on function public.can_view_photo_file(text) from public, anon;
grant execute on function public.can_view_photo_file(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false;
create policy "photos: read when allowed to see the photo" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.can_view_photo_file(name));

-- Words filter for captions and comments (owner decision pending; an empty list means no filter).
create function public.has_blocked_words(p_text text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements_text(coalesce((select value from public.app_settings where key = 'moderation.blocked_words'), '[]'::jsonb)) w
     where char_length(btrim(w)) > 0 and position(lower(btrim(w)) in lower(coalesce(p_text, ''))) > 0)
$$;
revoke execute on function public.has_blocked_words(text) from public, anon, authenticated;

-- Posting needs the Terms version in photos.required_terms_version (when set).
create function public.accepted_posting_terms(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select value #>> '{}' from public.app_settings where key = 'photos.required_terms_version') is null
      or exists (select 1 from public.consents c where c.user_id = p_user and c.kind = 'terms' and c.revoked_at is null
                    and c.version = (select value #>> '{}' from public.app_settings where key = 'photos.required_terms_version'))
$$;
revoke execute on function public.accepted_posting_terms(uuid) from public, anon, authenticated;

-- Accept the current posting Terms (the app shows the Terms first; recorded with its version).
create function public.accept_posting_terms() returns void
language plpgsql security definer set search_path = '' as $$
declare v_version text := (select value #>> '{}' from public.app_settings where key = 'photos.required_terms_version');
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if v_version is null or public.accepted_posting_terms(auth.uid()) then
    return;
  end if;
  insert into public.consents (user_id, kind, version) values (auth.uid(), 'terms', v_version);
end $$;
revoke execute on function public.accept_posting_terms() from public, anon;
grant execute on function public.accept_posting_terms() to authenticated;

-- ---------------------------------------------------------------------------
-- Upload (called by the photos Edge Function as the signed-in person, before it stores the files)
-- ---------------------------------------------------------------------------
create function public.create_photo(p_event uuid, p_caption text, p_disclaimer_version text, p_width integer, p_height integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_caption text := nullif(btrim(coalesce(p_caption, '')), '');
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_disclaimer_version is distinct from (select value #>> '{}' from public.app_settings where key = 'photos.disclaimer_version') then
    raise exception 'Tick the photo statement to post' using errcode = '22023';
  end if;
  if not public.accepted_posting_terms(v_uid) then
    raise exception 'Accept the updated Terms to post photos' using errcode = '22023';
  end if;
  perform public.check_rate_limit('photo_upload', public.setting_int('photos.uploads_per_hour', 20), interval '1 hour');
  if (select count(*) from public.photos where user_id = v_uid) >= public.setting_int('photos.per_person', 30) then
    raise exception 'You have reached the photo limit. Delete a photo to post a new one' using errcode = '22023';
  end if;
  if p_event is not null then
    if not exists (select 1 from public.check_ins where event_id = p_event and user_id = v_uid) then
      raise exception 'Only runners who checked in at this race can post to its gallery' using errcode = '22023';
    end if;
    if (select count(*) from public.photos where user_id = v_uid and event_id = p_event) >= public.setting_int('photos.per_runner_per_race', 5) then
      raise exception 'You have posted the most photos allowed for this race' using errcode = '22023';
    end if;
  end if;
  if v_caption is not null and char_length(v_caption) > public.setting_int('photos.caption_max', 300) then
    raise exception 'The caption is too long' using errcode = '22023';
  end if;
  if public.has_blocked_words(v_caption) then
    raise exception 'The caption contains words that aren''t allowed on RunLime' using errcode = '22023';
  end if;
  insert into public.photos (id, user_id, event_id, path, thumb_path, width, height, caption, disclaimer_version, expires_at)
  values (v_id, v_uid, p_event, v_uid || '/' || v_id || '.jpg', v_uid || '/' || v_id || '_t.jpg', p_width, p_height, v_caption,
          p_disclaimer_version, now() + make_interval(months => public.setting_int('photos.retention_months', 12)));
  return jsonb_build_object('id', v_id, 'path', v_uid || '/' || v_id || '.jpg', 'thumb_path', v_uid || '/' || v_id || '_t.jpg');
end $$;
revoke execute on function public.create_photo(uuid, text, text, integer, integer) from public, anon;
grant execute on function public.create_photo(uuid, text, text, integer, integer) to authenticated;

-- The owner deletes a photo; the Edge Function then deletes the files it returns.
create function public.delete_photo(p_photo uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_row public.photos;
begin
  delete from public.photos where id = p_photo and user_id = auth.uid() returning * into v_row;
  if v_row.id is null then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('path', v_row.path, 'thumb_path', v_row.thumb_path);
end $$;
revoke execute on function public.delete_photo(uuid) from public, anon;
grant execute on function public.delete_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reading: one card shape for feed, profile grid, race gallery and the photo screen
-- ---------------------------------------------------------------------------
create function public.photo_card(p public.photos) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'user_id', p.user_id, 'name', coalesce(pr.nickname, pr.display_name), 'avatar_path', public.visible_avatar(p.user_id, pr.avatar_path),
    'event_id', p.event_id, 'event_name', e.name, 'path', p.path, 'thumb_path', p.thumb_path, 'width', p.width, 'height', p.height,
    'caption', p.caption, 'comments_enabled', p.comments_enabled, 'created_at', p.created_at,
    'like_count', (select count(*) from public.photo_likes l where l.photo_id = p.id),
    'liked', exists (select 1 from public.photo_likes l where l.photo_id = p.id and l.user_id = auth.uid()),
    'comment_count', (select count(*) from public.photo_comments c where c.photo_id = p.id and not public.is_blocked_between(auth.uid(), c.user_id)),
    'is_mine', p.user_id = auth.uid(),
    'hidden', case when p.user_id = auth.uid() or public.is_admin() then p.hidden_at is not null end)
  from public.profiles pr left join public.events e on e.id = p.event_id
  where pr.id = p.user_id
$$;
revoke execute on function public.photo_card(public.photos) from public, anon, authenticated;

-- Following feed: own photos and photos of people you follow (approved), newest first, paged by created_at.
create function public.photo_feed(p_before timestamptz default null, p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(public.photo_card(p) order by p.created_at desc), '[]'::jsonb) from public.photos p where p.id in (
    select q.id from public.photos q
     where (q.user_id = auth.uid()
            or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = q.user_id and f.status = 'accepted'))
       and public.can_view_photo(q.id)
       and (p_before is null or q.created_at < p_before)
     order by q.created_at desc limit least(greatest(coalesce(p_limit, 20), 1), 50)));
end $$;
revoke execute on function public.photo_feed(timestamptz, integer) from public, anon;
grant execute on function public.photo_feed(timestamptz, integer) to authenticated;

-- Profile grid: a person's photos if you may see them (Private accounts: approved followers only).
create function public.profile_photos(p_user uuid, p_before timestamptz default null, p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not public.can_view_avatar(p_user) then
    return jsonb_build_object('visible', false, 'photos', '[]'::jsonb);
  end if;
  return jsonb_build_object('visible', true, 'photos', (select coalesce(jsonb_agg(public.photo_card(p) order by p.created_at desc), '[]'::jsonb) from public.photos p where p.id in (
    select q.id from public.photos q
     where q.user_id = p_user and public.can_view_photo(q.id) and (p_before is null or q.created_at < p_before)
     order by q.created_at desc limit least(greatest(coalesce(p_limit, 30), 1), 60))));
end $$;
revoke execute on function public.profile_photos(uuid, timestamptz, integer) from public, anon;
grant execute on function public.profile_photos(uuid, timestamptz, integer) to authenticated;

-- Race gallery: photos posted to the race that you may see.
create function public.race_gallery(p_event uuid, p_before timestamptz default null, p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'can_post', exists (select 1 from public.check_ins where event_id = p_event and user_id = auth.uid()),
    'photos', (select coalesce(jsonb_agg(public.photo_card(p) order by p.created_at desc), '[]'::jsonb) from public.photos p where p.id in (
      select q.id from public.photos q
       where q.event_id = p_event and public.can_view_photo(q.id) and (p_before is null or q.created_at < p_before)
       order by q.created_at desc limit least(greatest(coalesce(p_limit, 30), 1), 60))));
end $$;
revoke execute on function public.race_gallery(uuid, timestamptz, integer) from public, anon;
grant execute on function public.race_gallery(uuid, timestamptz, integer) to authenticated;

-- One photo with its comments (people blocked either way are left out).
create function public.photo_detail(p_photo uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_row public.photos;
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into v_row from public.photos where id = p_photo;
  if v_row.id is null or not public.can_view_photo(p_photo) then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  return public.photo_card(v_row) || jsonb_build_object('comments', (
    select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.user_id, 'name', coalesce(pr.nickname, pr.display_name),
                                                 'body', c.body, 'created_at', c.created_at, 'is_mine', c.user_id = auth.uid())
                              order by c.created_at), '[]'::jsonb)
      from public.photo_comments c join public.profiles pr on pr.id = c.user_id
     where c.photo_id = p_photo and not public.is_blocked_between(auth.uid(), c.user_id)));
end $$;
revoke execute on function public.photo_detail(uuid) from public, anon;
grant execute on function public.photo_detail(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Likes and comments
-- ---------------------------------------------------------------------------
create function public.like_photo(p_photo uuid, p_like boolean) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not public.can_view_photo(p_photo) then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  if p_like then
    insert into public.photo_likes (photo_id, user_id) values (p_photo, auth.uid()) on conflict do nothing;
  else
    delete from public.photo_likes where photo_id = p_photo and user_id = auth.uid();
  end if;
  return (select count(*)::int from public.photo_likes where photo_id = p_photo);
end $$;
revoke execute on function public.like_photo(uuid, boolean) from public, anon;
grant execute on function public.like_photo(uuid, boolean) to authenticated;

-- Who liked it: the photo's owner only.
create function public.photo_likers(p_photo uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.photos where id = p_photo and user_id = auth.uid()) then
    raise exception 'Only the photo''s owner can see who liked it' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'name', coalesce(pr.nickname, pr.display_name)) order by l.created_at desc), '[]'::jsonb)
            from public.photo_likes l join public.profiles pr on pr.id = l.user_id
           where l.photo_id = p_photo and not public.is_blocked_between(auth.uid(), l.user_id));
end $$;
revoke execute on function public.photo_likers(uuid) from public, anon;
grant execute on function public.photo_likers(uuid) to authenticated;

create function public.add_photo_comment(p_photo uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_row public.photos;
  v_id uuid;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select * into v_row from public.photos where id = p_photo;
  if v_row.id is null or not public.can_view_photo(p_photo) or public.is_blocked_between(v_uid, v_row.user_id) then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  if not v_row.comments_enabled then
    raise exception 'Comments are turned off for this photo' using errcode = '22023';
  end if;
  if not public.accepted_posting_terms(v_uid) then
    raise exception 'Accept the updated Terms to comment' using errcode = '22023';
  end if;
  if char_length(v_body) = 0 or char_length(v_body) > public.setting_int('comments.max_length', 500) then
    raise exception 'Comments are 1 to % characters', public.setting_int('comments.max_length', 500) using errcode = '22023';
  end if;
  if public.has_blocked_words(v_body) then
    raise exception 'The comment contains words that aren''t allowed on RunLime' using errcode = '22023';
  end if;
  perform public.check_rate_limit('photo_comment', public.setting_int('comments.per_hour', 30), interval '1 hour');
  insert into public.photo_comments (photo_id, user_id, body) values (p_photo, v_uid, v_body) returning id into v_id;
  if v_row.user_id <> v_uid then
    perform public.notify(v_row.user_id, 'photo_comment', 'New comment on your photo',
      (select coalesce(nickname, display_name) from public.profiles where id = v_uid) || ': ' || left(v_body, 100),
      jsonb_build_object('photo_id', p_photo));
  end if;
  return v_id;
end $$;
revoke execute on function public.add_photo_comment(uuid, text) from public, anon;
grant execute on function public.add_photo_comment(uuid, text) to authenticated;

-- The commenter deletes their own comment; the photo's owner deletes any comment on their photo.
create function public.delete_photo_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.photo_comments c
   where c.id = p_comment
     and (c.user_id = auth.uid() or exists (select 1 from public.photos p where p.id = c.photo_id and p.user_id = auth.uid()));
  if not found then
    raise exception 'Comment not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.delete_photo_comment(uuid) from public, anon;
grant execute on function public.delete_photo_comment(uuid) to authenticated;

create function public.set_photo_comments(p_photo uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.photos set comments_enabled = p_enabled where id = p_photo and user_id = auth.uid();
  if not found then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.set_photo_comments(uuid, boolean) from public, anon;
grant execute on function public.set_photo_comments(uuid, boolean) to authenticated;

-- Likes as a daily summary (one notification per owner), 18:41 Port of Spain.
create function public.send_photo_like_summaries() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  for r in select p.user_id, count(*) n from public.photo_likes l join public.photos p on p.id = l.photo_id
            where l.summarised_at is null and l.user_id <> p.user_id group by p.user_id loop
    perform public.notify(r.user_id, 'photo_likes', case when r.n = 1 then '1 new like on your photos' else r.n || ' new likes on your photos' end,
                          'Open your profile to see them.', '{}'::jsonb);
    v_n := v_n + 1;
  end loop;
  update public.photo_likes set summarised_at = now() where summarised_at is null;
  return v_n;
end $$;
revoke execute on function public.send_photo_like_summaries() from public, anon, authenticated;
select cron.schedule('photo-like-summaries', '41 22 * * *', $$select public.send_photo_like_summaries()$$);

-- ---------------------------------------------------------------------------
-- Reports: photos and comments; two reasons hide a photo at once; urgent alerts for them
-- ---------------------------------------------------------------------------
create function public.report_is_urgent(p public.report_category) returns boolean
language sql immutable set search_path = '' as $$
  select p in ('child_safety', 'child_identifiable', 'photo_of_me')
$$;

create or replace function public.report_category_label(p public.report_category) returns text
language sql immutable
set search_path = ''
as $$
  select case p
    when 'child_safety' then 'A child may be at risk'
    when 'child_identifiable' then 'A child is identifiable in this photo'
    when 'photo_of_me' then 'This is a photo of me'
    when 'sexual_content' then 'Nudity or sexual content'
    when 'harassment' then 'Bullying or harassment'
    when 'hate_or_violence' then 'Hate or violence'
    when 'impersonation' then 'Pretending to be someone else'
    when 'spam' then 'Spam or scam'
    else 'Something else' end
$$;

create or replace function public.submit_report(
  p_category public.report_category,
  p_target_kind public.report_target,
  p_target_user uuid default null,
  p_target_ref text default null,
  p_details text default ''
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ref text := nullif(btrim(coalesce(p_target_ref, '')), '');
  v_details text := btrim(coalesce(p_details, ''));
  v_target_user uuid := p_target_user;
  v_id uuid;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  perform public.check_rate_limit('report', public.setting_int('moderation.reports_per_hour', 10), interval '1 hour');
  if char_length(v_details) > 1000 then
    raise exception 'Please keep the details under 1,000 characters' using errcode = '22023';
  end if;
  if p_category in ('photo_of_me', 'child_identifiable') and p_target_kind <> 'photo' then
    raise exception 'That reason is only for photos' using errcode = '22023';
  end if;
  -- Photos and comments: the reported person is the owner/author, worked out here (never trusted from the phone).
  if p_target_kind = 'photo' then
    if v_ref is null or v_ref !~ '^[0-9a-f-]{36}$' or not public.can_view_photo(v_ref::uuid) then
      raise exception 'That photo was not found' using errcode = 'P0002';
    end if;
    select user_id into v_target_user from public.photos where id = v_ref::uuid;
  elsif p_target_kind = 'comment' then
    if v_ref is null or v_ref !~ '^[0-9a-f-]{36}$'
       or not exists (select 1 from public.photo_comments c where c.id = v_ref::uuid and public.can_view_photo(c.photo_id)) then
      raise exception 'That comment was not found' using errcode = 'P0002';
    end if;
    select user_id into v_target_user from public.photo_comments where id = v_ref::uuid;
  end if;
  if p_target_kind in ('profile_photo', 'profile', 'photo', 'comment') then
    if v_target_user is null or not exists (select 1 from public.profiles where id = v_target_user) then
      raise exception 'That person was not found' using errcode = 'P0002';
    end if;
    if v_target_user = v_uid then
      raise exception 'You cannot report yourself' using errcode = '22023';
    end if;
  end if;
  if p_target_kind = 'profile_photo' then
    select avatar_path into v_ref from public.profiles where id = v_target_user;
    if v_ref is null then
      raise exception 'This person has no profile photo' using errcode = '22023';
    end if;
  end if;
  if p_target_kind = 'general' and char_length(v_details) < 10 then
    raise exception 'Please describe the concern in at least 10 characters' using errcode = '22023';
  end if;
  insert into public.reports (reporter_id, category, target_kind, target_user_id, target_ref, details)
  values (v_uid, p_category, p_target_kind,
          case when p_target_kind in ('profile_photo', 'profile', 'photo', 'comment') then v_target_user end, v_ref, v_details)
  returning id into v_id;
  -- Owner -03: these two reasons hide the photo at once, until an admin reviews it.
  if p_target_kind = 'photo' and p_category in ('photo_of_me', 'child_identifiable') then
    perform set_config('runlime.audit_reason', 'Hidden at once: ' || public.report_category_label(p_category), true);
    update public.photos set hidden_at = now(), hidden_reason = public.report_category_label(p_category)
     where id = v_ref::uuid and hidden_at is null;
  end if;
  return v_id;
end;
$$;

create or replace function public.notify_admins_of_report() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare r record; v_site text := (select value #>> '{}' from public.app_settings where key = 'legal.website');
begin
  for r in select distinct user_id from public.user_roles where role in ('super_admin', 'platform_admin') loop
    perform public.notify(r.user_id, 'report_received',
      case when new.category = 'child_safety' then 'Urgent report: a child may be at risk'
           when public.report_is_urgent(new.category) then 'Urgent report: ' || public.report_category_label(new.category)
           else 'New report: ' || public.report_category_label(new.category) end,
      case when new.category = 'child_safety' then 'Review it in the admin console now. Child-safety reports come first.'
           when public.report_is_urgent(new.category) then 'The photo is hidden until you review it. Review it in the admin console now.'
           else 'Review it in the admin console within 48 hours.' end,
      jsonb_build_object('report_id', new.id, 'url', case when v_site is not null then rtrim(v_site, '/') || '/admin/reports' end));
  end loop;
  return null;
end;
$$;

create or replace function public.dispatch_admin_alerts(p_daily boolean default false) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare v_url text; v_secret text;
begin
  if p_daily then
    if not exists (select 1 from public.reports where not public.report_is_urgent(category) and status = 'open' and summary_emailed_at is null) then
      return false;
    end if;
  elsif not exists (select 1 from public.reports where public.report_is_urgent(category) and alert_emailed_at is null and created_at > now() - interval '2 days') then
    return false;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'admin_alerts_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'admin_alerts_secret';
  if v_url is null or v_secret is null then
    return false;
  end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-dispatch-secret', v_secret),
                        body := jsonb_build_object('mode', case when p_daily then 'daily' else 'urgent' end));
  return true;
end;
$$;

-- Admin queue: urgent reasons first.
create or replace function public.admin_reports(p_status public.report_status default 'open') returns table (
  id uuid, category public.report_category, target_kind public.report_target, target_user_id uuid, target_name text,
  target_ref text, current_avatar_path text, details text, status public.report_status, created_at timestamptz,
  resolved_at timestamptz, resolution_note text, reports_against_user bigint
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select r.id, r.category, r.target_kind, r.target_user_id, p.display_name, r.target_ref, p.avatar_path, r.details, r.status,
           r.created_at, r.resolved_at, r.resolution_note,
           (select count(*) from public.reports r2 where r2.target_user_id = r.target_user_id and r.target_user_id is not null)
      from public.reports r left join public.profiles p on p.id = r.target_user_id
     where r.status = p_status
     order by (r.category = 'child_safety') desc, public.report_is_urgent(r.category) desc, r.created_at
     limit 200;
end;
$$;

-- What a photo or comment report is about, for the admin queue (the photo stays viewable to admins when hidden).
create function public.admin_report_content(p_report uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_r public.reports;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select * into v_r from public.reports where id = p_report;
  if v_r.target_kind = 'photo' and v_r.target_ref ~ '^[0-9a-f-]{36}$' then
    return (select jsonb_build_object('kind', 'photo', 'photo_id', p.id, 'path', p.path, 'thumb_path', p.thumb_path, 'caption', p.caption,
                                      'hidden', p.hidden_at is not null, 'hidden_reason', p.hidden_reason, 'event_name', e.name)
              from public.photos p left join public.events e on e.id = p.event_id where p.id = v_r.target_ref::uuid);
  elsif v_r.target_kind = 'comment' and v_r.target_ref ~ '^[0-9a-f-]{36}$' then
    return (select jsonb_build_object('kind', 'comment', 'comment_id', c.id, 'body', c.body, 'photo_id', c.photo_id)
              from public.photo_comments c where c.id = v_r.target_ref::uuid);
  end if;
  return null;
end $$;
revoke execute on function public.admin_report_content(uuid) from public, anon;
grant execute on function public.admin_report_content(uuid) to authenticated;

-- Admin: keep hidden / show again after review (audited with the note).
create function public.admin_set_photo_hidden(p_photo uuid, p_hidden boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(v_note) < 3 then
    raise exception 'Add a short note' using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', v_note, true);
  update public.photos set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                           hidden_reason = case when p_hidden then coalesce(hidden_reason, 'Hidden by an admin') end
   where id = p_photo;
  if not found then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.admin_set_photo_hidden(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_photo_hidden(uuid, boolean, text) to authenticated;

-- Admin removes a photo (the Edge Function deletes the files it returns) and closes the open reports about it.
create function public.admin_remove_photo(p_photo uuid, p_report uuid default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.photos;
  v_note text := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Photo removed');
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select * into v_row from public.photos where id = p_photo for update;
  if v_row.id is null then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  perform set_config('runlime.audit_reason', v_note, true);
  if p_report is null then
    insert into public.reports (reporter_id, category, target_kind, target_user_id, target_ref, details)
    values (null, 'other', 'photo', v_row.user_id, p_photo::text, 'Removed by an admin');
  end if;
  update public.reports set status = 'actioned', resolved_at = now(), resolved_by = auth.uid(), resolution_note = v_note
   where status = 'open' and target_kind = 'photo' and target_ref = p_photo::text;
  delete from public.photos where id = p_photo;
  return jsonb_build_object('path', v_row.path, 'thumb_path', v_row.thumb_path);
end $$;
revoke execute on function public.admin_remove_photo(uuid, uuid, text) from public, anon;
grant execute on function public.admin_remove_photo(uuid, uuid, text) to authenticated;

create function public.admin_remove_comment(p_comment uuid, p_report uuid default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.photo_comments;
  v_note text := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Comment removed');
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select * into v_row from public.photo_comments where id = p_comment;
  if v_row.id is null then
    raise exception 'Comment not found' using errcode = 'P0002';
  end if;
  perform set_config('runlime.audit_reason', v_note, true);
  if p_report is null then
    insert into public.reports (reporter_id, category, target_kind, target_user_id, target_ref, details)
    values (null, 'other', 'comment', v_row.user_id, p_comment::text, 'Removed by an admin');
  end if;
  update public.reports set status = 'actioned', resolved_at = now(), resolved_by = auth.uid(), resolution_note = v_note
   where status = 'open' and target_kind = 'comment' and target_ref = p_comment::text;
  delete from public.photo_comments where id = p_comment;
end $$;
revoke execute on function public.admin_remove_comment(uuid, uuid, text) from public, anon;
grant execute on function public.admin_remove_comment(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Retention and account deletion: file paths for the Edge Function (service role only)
-- ---------------------------------------------------------------------------
create function public.expired_photo_files(p_limit integer default 500) returns table (id uuid, path text, thumb_path text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.path, p.thumb_path from public.photos p where p.expires_at < now() order by p.expires_at limit p_limit
$$;
revoke execute on function public.expired_photo_files(integer) from public, anon, authenticated;
grant execute on function public.expired_photo_files(integer) to service_role;

-- Before an account is deleted, the app asks the photos Edge Function to delete the person's files; it reads them here.
create function public.my_photo_files() returns table (path text, thumb_path text)
language sql stable security definer set search_path = '' as $$
  select p.path, p.thumb_path from public.photos p where p.user_id = auth.uid()
$$;
revoke execute on function public.my_photo_files() from public, anon;
grant execute on function public.my_photo_files() to authenticated;
