-- Q27 (owner, 25 Dec 2026) and IR-N05, IR-N06 (independent review 2026-12-25-01).
-- New-race alerts (all races) and registration deadline reminders are on by default, also for people without saved settings or
-- preferences. Three choices: All (smart_races, scope 'all'), Only my preferences (smart_races, scope 'preferences') and Off.
-- smart_races stays the on/off switch, so build 11, which only knows the two switches, keeps working.
alter table public.notification_settings
  alter column smart_races set default true,
  alter column smart_deadlines set default true,
  add column smart_races_scope text not null default 'all' check (smart_races_scope in ('all', 'preferences'));

-- Existing accounts: switched on once (owner's answer). Everyone gets a row, because build 11 shows "off" when there is none.
update public.notification_settings set smart_races = true, smart_deadlines = true where not (smart_races and smart_deadlines);
insert into public.notification_settings (user_id) select id from public.profiles on conflict (user_id) do nothing;
create function public.start_notification_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return null;
end $$;
revoke execute on function public.start_notification_settings() from public, anon, authenticated;
create trigger profiles_notification_settings after insert on public.profiles for each row execute function public.start_notification_settings();

-- "Only my preferences" uses the same area and distance rules as before, and covers deadline reminders too.
create or replace function public.smart_matches(p_event uuid, p_deadline boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  select * into e from public.events where id = p_event and status = 'published' and starts_at > now();
  if not found or e.registration_closes_at <= now() then return; end if;
  insert into public.notifications (user_id, kind, title, body, data)
  select u.id, 'smart_race',
         case when p_deadline then 'Registration closes soon' when s.scope = 'all' then 'New race on the calendar' else 'New race in your area' end,
         e.name || case when p_deadline then ' · ' || to_char(e.registration_closes_at at time zone 'America/Port_of_Spain', 'DD Mon HH24:MI') || ' TT' else '' end,
         jsonb_build_object('event_id', e.id, 'deadline', p_deadline)
    from public.profiles u
    left join public.notification_settings n on n.user_id = u.id
    cross join lateral (select coalesce(n.smart_races_scope, 'all') as scope) s
   where public.recipient_feature(u.id, 'smart_alerts')
     and coalesce(case when p_deadline then n.smart_deadlines else n.smart_races end, true)
     and (s.scope = 'all' or exists (
       select 1 from public.user_preferences p
        where p.user_id = u.id and e.region_id = any (p.region_ids)
          and exists (select 1 from public.event_distances d cross join unnest(p.distance_km) k
                       where d.event_id = e.id and ((k = 0 and d.distance_km < 5) or (k > 0 and abs(d.distance_km - k) <= 0.5)))));
end $$;

-- IR-N05: the first publication also counts when the race was rejected before. published_at is set at the first publication
-- and kept, so a race that comes back is not announced again.
create or replace function public.new_race_alert() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or (old.status in ('draft', 'pending_approval', 'rejected') and old.published_at is null))
  then perform public.smart_matches(new.id, false); end if;
  return new;
end $$;
