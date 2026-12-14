alter table public.profiles add column profile_theme text not null default 'classic' check(profile_theme in ('classic','forest','night')),
 add column showcase_badge text;

create function public.profile_style(p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('theme',p.profile_theme,'badge',
   case when (auth.uid()=p.id or not p.badges_hidden) and exists(
    select 1 from public.user_badges b where b.user_id=p.id and b.badge=p.showcase_badge)
   then p.showcase_badge end)
 from public.profiles p where p.id=p_user and (auth.uid()=p_user or public.can_see_details(p_user))
$$;
create function public.save_profile_style(p_theme text,p_badge text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_theme<>'classic' and not public.feature_open('themes') then raise exception 'Theme unavailable' using errcode='42501'; end if;
 if p_badge is not null and (not public.feature_open('showcase') or not exists(
   select 1 from public.user_badges b where b.user_id=auth.uid() and b.badge=p_badge))
 then raise exception 'Only earned badges' using errcode='42501'; end if;
 update public.profiles set profile_theme=p_theme,showcase_badge=p_badge where id=auth.uid();
end $$;
revoke execute on function public.profile_style(uuid),public.save_profile_style(text,text) from public,anon;
grant execute on function public.profile_style(uuid),public.save_profile_style(text,text) to authenticated;
