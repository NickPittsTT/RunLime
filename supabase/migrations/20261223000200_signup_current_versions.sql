-- FA-07 (owner message 2026-12-23-02): the Terms and Privacy versions recorded at sign-up must be the ones published
-- now, so nobody is recorded as accepting text they were not shown. Before, any non-empty version was accepted (the
-- website could store "unpublished"). Only the version check changed.
create function public.current_legal_version(p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select version from public.legal_documents
   where slug = p_slug and published_at is not null and published_at <= now()
   order by published_at desc limit 1
$$;
revoke execute on function public.current_legal_version(text) from public, anon, authenticated;

create or replace function public.complete_signup(p_date_of_birth date, p_display_name text, p_nickname text, p_home_region_id uuid, p_terms_version text, p_privacy_version text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    return jsonb_build_object('status', 'exists');
  end if;
  if not public.is_adult(p_date_of_birth) then
    delete from auth.users where id = v_uid;
    return jsonb_build_object('status', 'blocked');
  end if;
  if not exists (select 1 from public.regions where id = p_home_region_id and kind = 'area') then
    raise exception 'Unknown home area' using errcode = '22023';
  end if;
  if coalesce(p_terms_version, '') = '' or coalesce(p_privacy_version, '') = '' then
    raise exception 'Terms and privacy policy must be accepted' using errcode = '22023';
  end if;
  if p_terms_version is distinct from public.current_legal_version('terms')
     or p_privacy_version is distinct from public.current_legal_version('privacy') then
    raise exception 'The Terms of Use or Privacy Policy changed. Please read them again, then accept.' using errcode = '22023';
  end if;
  if nullif(btrim(p_nickname), '') is not null and exists (select 1 from public.profiles where lower(nickname) = lower(btrim(p_nickname))) then
    raise exception 'That nickname is already taken. Choose another, or leave it empty.' using errcode = '22023';
  end if;

  insert into public.profiles (id, display_name, nickname, date_of_birth, home_region_id)
  values (v_uid, btrim(p_display_name), nullif(btrim(p_nickname), ''), p_date_of_birth, p_home_region_id);

  insert into public.user_roles (user_id, role) values (v_uid, 'participant');
  insert into public.consents (user_id, kind, version) values
    (v_uid, 'terms', p_terms_version),
    (v_uid, 'privacy', p_privacy_version);

  -- Data minimisation: DOB now lives only in profiles.
  update auth.users
     set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) - 'date_of_birth'
   where id = v_uid;

  return jsonb_build_object('status', 'ok');
end;
$$;
