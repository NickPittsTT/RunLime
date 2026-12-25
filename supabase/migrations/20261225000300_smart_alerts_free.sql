-- Owner, 25 Dec 2026 (review of Part B, PB-1): new-race alerts and registration deadline reminders stay free for ever.
-- 'smart_alerts' joins the never-paywalled features, whatever the Premium switch or a setting says.
create or replace function public.recipient_feature(p_user uuid, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_id in ('leaderboards', 'badges', 'tracker', 'safety', 'live_location', 'download', 'lock_screen', 'basic_alerts', 'privacy',
                  'delete_account', 'basic_voice', 'daily_steps', 'step_goal', 'step_history', 'featured', 'smart_alerts') then true
    when not coalesce((public.premium_status() ->> 'enabled')::boolean, false) then true
    when exists (select 1 from public.app_settings where key = 'premium.features.' || p_id and value = '"free"'::jsonb) then true
    else p_user is not null and public.recipient_active(p_user) end
$$;

create or replace function public.has_feature(p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (p_feature in ('leaderboards', 'badges', 'tracker', 'safety', 'live_location', 'download', 'lock_screen', 'basic_alerts', 'privacy',
                        'delete_account', 'basic_voice', 'daily_steps', 'step_goal', 'step_history', 'smart_alerts')
          or exists (select 1 from public.app_settings where key = 'premium.features.' || p_feature))
     and public.feature_open(p_feature)
$$;

-- Build 11 and before read this setting themselves, so it says free too, and cannot be set back.
insert into public.app_settings (key, value, is_public, description)
values ('premium.features.smart_alerts', '"free"', true, 'New-race alerts and registration deadline reminders: always free (owner, 25 Dec 2026)')
on conflict (key) do update set value = excluded.value, is_public = true, description = excluded.description;
alter table public.app_settings add constraint smart_alerts_always_free check (key <> 'premium.features.smart_alerts' or value = '"free"'::jsonb);
