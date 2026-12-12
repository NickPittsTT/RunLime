-- Owner message 2026-12-12-01 (5g): the 12-month photo deletion runs. A daily job calls the photos function with a
-- dispatch secret kept in Vault; the same value is the PHOTOS_PURGE_SECRET function secret. Both are set by the
-- "Configure photo purge" workflow (the only credential the owner approved here). Until it has run, the job does nothing.
create function public.set_photo_purge_config(p_url text, p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_url !~ '^https?://' or char_length(coalesce(p_secret, '')) < 32 then
    raise exception 'A URL and a secret of at least 32 characters are required' using errcode = '22023';
  end if;
  select id into v_id from vault.secrets where name = 'photo_purge_url';
  if v_id is null then perform vault.create_secret(p_url, 'photo_purge_url'); else perform vault.update_secret(v_id, p_url); end if;
  select id into v_id from vault.secrets where name = 'photo_purge_secret';
  if v_id is null then perform vault.create_secret(p_secret, 'photo_purge_secret'); else perform vault.update_secret(v_id, p_secret); end if;
end;
$$;
revoke execute on function public.set_photo_purge_config(text, text) from public, anon, authenticated;
grant execute on function public.set_photo_purge_config(text, text) to service_role;

create function public.dispatch_photo_purge() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.expired_photo_files(1)) then
    return false;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'photo_purge_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'photo_purge_secret';
  if v_url is null or v_secret is null then
    return false;
  end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-dispatch-secret', v_secret),
                        body := '{"action":"purge"}'::jsonb);
  return true;
end;
$$;
revoke execute on function public.dispatch_photo_purge() from public, anon, authenticated;
select cron.schedule('photo-purge', '37 5 * * *', $$select public.dispatch_photo_purge()$$);
