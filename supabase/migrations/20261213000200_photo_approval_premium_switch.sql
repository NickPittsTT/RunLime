-- Owner message 2026-12-12-04.
-- Slice 6.11: photo approval switch `photos.require_approval`, OFF by default (post-moderation stays the pilot default).
--   When on, every new photo is hidden ("Waiting for approval") until an admin approves it at /admin/photos. The
--   uploader always sees their own photo; admins approve (unhide) or remove; both audited.
-- Slice 6.24: Premium groundwork, `premium.enabled` OFF for the pilot. No payments, prices or store billing here.

insert into public.app_settings (key, value, is_public, description) values
  ('photos.require_approval', 'false', true, 'Photos: when true, new photos stay hidden until an admin approves them at /admin/photos. Off = post-moderation (pilot default).'),
  ('premium.enabled', 'false', true, 'Premium: when false (pilot), every feature is free and no Premium screen or price is shown. Payments are Phase 7.')
on conflict (key) do nothing;

alter table public.photos add column awaiting_approval boolean not null default false;
create index photos_awaiting on public.photos (created_at) where awaiting_approval;

create function public.photos_hold_for_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'photos.require_approval'), false) then
    new.awaiting_approval := true;
    new.hidden_at := coalesce(new.hidden_at, now());
    new.hidden_reason := coalesce(new.hidden_reason, 'Waiting for approval');
  end if;
  return new;
end $$;
revoke execute on function public.photos_hold_for_approval() from public, anon, authenticated;
create trigger photos_hold_for_approval before insert on public.photos
  for each row execute function public.photos_hold_for_approval();

-- Admin queue: newest waiting photos first. Only what review needs (no names, no email).
create function public.admin_photo_queue(p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'thumb_path', p.thumb_path, 'path', p.path, 'caption', p.caption,
                                        'race', e.name, 'created_at', p.created_at) order by p.created_at)
    from (select * from public.photos where awaiting_approval order by created_at limit least(greatest(coalesce(p_limit, 50), 1), 200)) p
    left join public.events e on e.id = p.event_id), '[]'::jsonb);
end $$;
revoke execute on function public.admin_photo_queue(integer) from public, anon;
grant execute on function public.admin_photo_queue(integer) to authenticated;

create function public.admin_approve_photo(p_photo uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Approved (photo approval switch)', true);
  update public.photos set awaiting_approval = false, hidden_at = null, hidden_reason = null
   where id = p_photo and awaiting_approval;
  if not found then
    raise exception 'That photo isn''t waiting for approval' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.admin_approve_photo(uuid) from public, anon;
grant execute on function public.admin_approve_photo(uuid) to authenticated;

-- The uploader (and admins) see whether their photo is waiting for approval, so the app can say so.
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
    'hidden', case when p.user_id = auth.uid() or public.is_admin() then p.hidden_at is not null end,
    'awaiting_approval', case when p.user_id = auth.uid() or public.is_admin() then p.awaiting_approval end)
  from public.profiles pr left join public.events e on e.id = p.event_id
  where pr.id = p.user_id
$$;
revoke execute on function public.photo_card(public.photos) from public, anon, authenticated;

-- An admin removing a waiting photo uses admin_remove_photo (it deletes the row; the queue empties with it).

-- Premium entitlement (6.24). While premium.enabled is false nobody is "Premium" and nothing is locked: callers treat
-- every feature as free. `active` stays false until Phase 7 adds store subscriptions (RevenueCat).
create function public.premium_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'enabled', coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'premium.enabled'), false),
    'active', false)
$$;
revoke execute on function public.premium_status() from public, anon;
grant execute on function public.premium_status() to authenticated;
