-- FA-13 (owner message 2026-12-23-02): files that could not be deleted are written down and deleted later by the daily
-- photo purge, so deleting an account never leaves a file that nobody knows about.
create table public.file_deletions (
  bucket text not null check (bucket in ('avatars', 'photos', 'chat-images', 'feedback-screenshots')),
  path text not null check (char_length(path) between 1 and 200),
  queued_at timestamptz not null default now(),
  primary key (bucket, path)
);
comment on table public.file_deletions is 'Files waiting to be deleted by the daily purge. Server only; a row goes once its file is gone.';
alter table public.file_deletions enable row level security;
revoke all on public.file_deletions from public, anon, authenticated;

create function public.queue_file_deletions(p_bucket text, p_paths text[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.file_deletions (bucket, path) select p_bucket, p from unnest(p_paths) p where p is not null on conflict do nothing
$$;
-- What still has to go. Entries whose file is gone are finished and removed first.
create function public.due_file_deletions(p_limit integer default 500) returns table (bucket text, path text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.file_deletions f
   where not exists (select 1 from storage.objects o where o.bucket_id = f.bucket and o.name = f.path);
  return query select f.bucket, f.path from public.file_deletions f order by f.queued_at limit p_limit;
end $$;
revoke execute on function public.queue_file_deletions(text, text[]) from public, anon, authenticated;
revoke execute on function public.due_file_deletions(integer) from public, anon, authenticated;
grant execute on function public.queue_file_deletions(text, text[]) to service_role;
grant execute on function public.due_file_deletions(integer) to service_role;

-- The daily job also runs for files that wait.
create or replace function public.dispatch_photo_purge() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.expired_photo_files(1)) and not exists (select 1 from public.file_deletions) then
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

-- Account deletion: whatever file of this person is still stored (the app or website could not reach the file
-- functions) is written down before the account goes. Images kept as evidence of a chat report are left out, as before.
create or replace function public.delete_my_account() returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if public.has_role('super_admin') then
    raise exception 'The super admin account cannot be self-deleted; transfer ownership first.' using errcode = '42501';
  end if;
  insert into public.file_deletions (bucket, path)
  select o.bucket_id, o.name from storage.objects o
   where (o.bucket_id in ('avatars', 'photos', 'feedback-screenshots') and starts_with(o.name, auth.uid()::text || '/'))
      or (o.bucket_id = 'chat-images' and o.name in (select f.path from public.my_chat_image_files() f))
  on conflict do nothing;
  delete from auth.users where id = auth.uid();
end;
$$;
