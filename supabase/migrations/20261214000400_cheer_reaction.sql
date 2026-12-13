-- Owner message 2026-12-13-06 §1.6: photo reactions on in the Phase 6 build with one default, "Cheer": a lime icon with a
-- count, one per person per photo, tap again to undo. No list of who reacted beyond the count and "you" (so the
-- owner-only likers list goes). No "Like" wording. The style stays switchable by a setting so the owner can change it
-- after trying it. Storage keeps the photo_likes table (internal name only).
insert into public.app_settings (key, value, is_public, description) values
  ('photos.reactions_enabled', 'true', true, 'Photo reactions on or off (owner 2026-12-13-06: on).'),
  ('photos.reaction_style', '"cheer"', true, 'Photo reaction style shown in the app. "cheer" (owner default, 13 Dec 2026). Changeable after the owner tries it.')
on conflict (key) do nothing;

create or replace function public.like_photo(p_photo uuid, p_like boolean) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'photos.reactions_enabled'), true) then
    raise exception 'Reactions are turned off' using errcode = '22023';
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

-- Nobody sees a list of who reacted.
drop function public.photo_likers(uuid);

create or replace function public.send_photo_like_summaries() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  for r in select p.user_id, count(*) n from public.photo_likes l join public.photos p on p.id = l.photo_id
            where l.summarised_at is null and l.user_id <> p.user_id group by p.user_id loop
    perform public.notify(r.user_id, 'photo_likes', case when r.n = 1 then '1 new cheer on your photos' else r.n || ' new cheers on your photos' end,
                          'Open your profile to see them.', '{}'::jsonb);
    v_n := v_n + 1;
  end loop;
  update public.photo_likes set summarised_at = now() where summarised_at is null;
  return v_n;
end $$;
