-- Pilot remains open. Only the explicitly listed candidates can ever be gated.
insert into public.app_settings(key,value,is_public,description)
select 'premium.features.' || id, to_jsonb(case when id in ('first5k','music','featured') then 'free'::text else 'premium' end),
 true, 'Feature access after the pilot (free or premium): ' || id
from unnest(array['plans','workouts','first5k','race_pace','stats','health','cards','themes','showcase',
 'smart_alerts','club_dashboard','announcements','organiser_analytics','featured','workplace','music',
 'history_full','analysis','reminders_unlimited','gpx_export','sponsor_free']) as x(id)
on conflict(key) do nothing;
alter table public.app_settings add constraint premium_feature_value check
 (key not like 'premium.features.%' or value in ('"free"'::jsonb,'"premium"'::jsonb));

create function public.feature_open(p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
 select case when p_id in ('leaderboards','badges','tracker','safety','live_location','download','lock_screen',
 'basic_alerts','privacy','delete_account','basic_voice') then true
 else not coalesce((public.premium_status()->>'enabled')::boolean,false)
   or coalesce((public.premium_status()->>'active')::boolean,false)
   or not exists(select 1 from public.app_settings where key='premium.features.'||p_id and value='"premium"'::jsonb)
 end
$$;
revoke execute on function public.feature_open(text) from public,anon;
grant execute on function public.feature_open(text) to authenticated;

create or replace function public.my_entitlements() returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('tracker',true) || coalesce(jsonb_object_agg(substring(key from 18),
 public.feature_open(substring(key from 18))),'{}'::jsonb)
 from public.app_settings where key like 'premium.features.%'
$$;

create or replace function public.has_feature(p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
 select case when p_feature in ('leaderboards','badges','tracker','safety','live_location','download','lock_screen',
 'basic_alerts','privacy','delete_account','basic_voice') then true
 when exists(select 1 from public.app_settings where key='premium.features.'||p_feature)
 then public.feature_open(p_feature) else false end
$$;
