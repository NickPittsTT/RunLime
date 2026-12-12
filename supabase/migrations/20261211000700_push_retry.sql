-- External review T4 (owner message 2026-12-12-03 §2e): push-dispatch stamped push_sent_at on up to 500 notifications
-- BEFORE calling Expo, so a 429/5xx (or a crash) lost them for good. Now: notifications are claimed for a few minutes
-- (so two overlapping runs never send the same one), marked sent only once Expo accepted them (or they can't be
-- delivered: no live phone, phone gone), and retried after the claim runs out, up to push.max_attempts times.
alter table public.notifications
  add column push_attempts integer not null default 0,
  add column push_claimed_at timestamptz;

insert into public.app_settings (key, value, is_public, description) values
  ('push.max_attempts', '5', false, 'Phone notifications: how many times sending is tried before giving up (Expo errors such as 429 or 5xx are retried).'),
  ('push.claim_minutes', '5', false, 'Phone notifications: a batch being sent is reserved for this many minutes; if it is not marked sent by then it is tried again.')
on conflict (key) do nothing;

-- Service role only (push-dispatch). Claims up to p_limit unsent notifications from the last hour that are not
-- already claimed and have attempts left; returns them for sending.
create or replace function public.claim_push_batch(p_limit integer default 500) returns table (id uuid, user_id uuid, kind text, title text, body text, data jsonb)
language sql security definer
set search_path = ''
as $$
  with picked as (
    select n.id from public.notifications n
     where n.push_sent_at is null and n.created_at > now() - interval '1 hour'
       and n.push_attempts < public.setting_int('push.max_attempts', 5)
       and (n.push_claimed_at is null or n.push_claimed_at < now() - make_interval(mins => public.setting_int('push.claim_minutes', 5)))
     order by n.created_at
     limit greatest(1, least(p_limit, 500))
     for update skip locked
  )
  update public.notifications n set push_claimed_at = now(), push_attempts = n.push_attempts + 1
    from picked where n.id = picked.id
  returning n.id, n.user_id, n.kind::text, n.title, n.body, n.data
$$;
revoke execute on function public.claim_push_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;

-- The every-minute wake-up skips notifications that are claimed right now or out of attempts.
create or replace function public.dispatch_push() returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.notifications n join public.push_tokens t on t.user_id = n.user_id
                  where n.push_sent_at is null and n.created_at > now() - interval '1 hour'
                    and n.push_attempts < public.setting_int('push.max_attempts', 5)
                    and (n.push_claimed_at is null or n.push_claimed_at < now() - make_interval(mins => public.setting_int('push.claim_minutes', 5)))
                    and exists (select 1 from auth.sessions s where s.id = t.session_id and s.user_id = t.user_id))
     and not exists (select 1 from public.push_receipts where created_at < now() - interval '15 minutes') then
    return false;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_dispatch_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
  if v_url is null or v_secret is null then
    return false;
  end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-dispatch-secret', v_secret), body := '{}'::jsonb);
  return true;
end;
$$;
revoke execute on function public.dispatch_push from public, anon, authenticated;
