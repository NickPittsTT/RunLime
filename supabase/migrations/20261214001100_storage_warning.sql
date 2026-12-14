-- Owner, 14 Dec (answers to the 14 Dec report): pilot data stays on the current free Supabase project. Photos and
-- chat images are compressed harder, and admins are warned when file storage passes 80% of the free 1 GB or the
-- database passes 80% of 500 MB. Supabase Pro at public launch, or sooner if a warning fires; no spending now.

insert into public.app_settings (key, value, is_public, description) values
  ('storage.free_file_bytes', '1073741824', false, 'Free-plan file storage limit in bytes (1 GB). Used only for the admin warning.'),
  ('storage.free_db_bytes', '524288000', false, 'Free-plan database size limit in bytes (500 MB). Used only for the admin warning.'),
  ('storage.warn_percent', '80', false, 'Warn admins (console banner and daily email) when file storage or the database passes this share of the free limits.'),
  ('chat.image_max_px', '1280', true, 'Chat photos: longest side after resizing on the phone, in pixels.'),
  ('chat.image_quality', '0.7', true, 'Chat photos: JPEG quality used on the phone (0 to 1).')
on conflict (key) do nothing;

-- Race photos: smaller files (owner, 14 Dec). Only changes values still at the original defaults.
update public.app_settings set value = '1280' where key = 'photos.max_px' and value #>> '{}' = '1600';
update public.app_settings set value = '0.7' where key = 'photos.quality' and value #>> '{}' = '0.8';

-- Sizes now, against the free limits. Read by the admin console (admin_storage_usage) and the daily alert email
-- (service role only).
create function public.storage_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_files bigint;
  v_db bigint := pg_database_size(current_database());
  v_file_limit bigint := coalesce(public.setting_int('storage.free_file_bytes', 1073741824), 1073741824);
  v_db_limit bigint := coalesce(public.setting_int('storage.free_db_bytes', 524288000), 524288000);
  v_warn integer := public.setting_int('storage.warn_percent', 80);
  v_buckets jsonb;
begin
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) into v_files from storage.objects o;
  select coalesce(jsonb_object_agg(b.bucket_id, b.bytes), '{}'::jsonb) into v_buckets
    from (select o.bucket_id, sum((o.metadata ->> 'size')::bigint) as bytes from storage.objects o group by o.bucket_id) b;
  return jsonb_build_object(
    'file_bytes', v_files, 'file_limit', v_file_limit, 'file_percent', round(100.0 * v_files / greatest(v_file_limit, 1), 1),
    'db_bytes', v_db, 'db_limit', v_db_limit, 'db_percent', round(100.0 * v_db / greatest(v_db_limit, 1), 1),
    'warn_percent', v_warn,
    'file_warn', 100.0 * v_files / greatest(v_file_limit, 1) >= v_warn,
    'db_warn', 100.0 * v_db / greatest(v_db_limit, 1) >= v_warn,
    'by_bucket', v_buckets);
end $$;
revoke execute on function public.storage_usage() from public, anon, authenticated;
grant execute on function public.storage_usage() to service_role;

create function public.admin_storage_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return public.storage_usage();
end $$;
revoke execute on function public.admin_storage_usage() from public, anon;
grant execute on function public.admin_storage_usage() to authenticated;
