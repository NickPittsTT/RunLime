-- Owner message 2026-12-12-01 §2: race-centred photos. Every photo card carries its race's date and time zone, so the
-- app can group photos by race and race day and show the race name and date on each photo.
create or replace function public.photo_card(p public.photos) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'user_id', p.user_id, 'name', coalesce(pr.nickname, pr.display_name), 'avatar_path', public.visible_avatar(p.user_id, pr.avatar_path),
    'event_id', p.event_id, 'event_name', e.name, 'event_starts_at', e.starts_at, 'event_timezone', e.timezone,
    'path', p.path, 'thumb_path', p.thumb_path, 'width', p.width, 'height', p.height,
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
