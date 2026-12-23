-- L-5 (owner, 23 Dec 2026): a race's medical tent and emergency contact are deleted automatically 2 days after the race.
-- The count starts from the race's current date, so a race postponed to a new date keeps its details until 2 days after
-- that. A cancelled race counts from the date it was planned for. A race postponed without a new date has no date to count
-- from: it keeps them until it gets one, or is cancelled.
-- The phone's copy ends earlier: at the end of race day, or 12 hours after the start (FA-14).
insert into public.app_settings (key, value, is_public, description) values
  ('emergency.race_details_days', '2', false, 'A race''s medical tent and emergency contact are deleted this many days after the race.')
on conflict (key) do nothing;

create function public.purge_event_emergency() returns integer
language sql security definer set search_path = '' as $$
  with gone as (
    delete from public.event_emergency m using public.events e
     where e.id = m.event_id
       and not (e.status = 'postponed' and e.original_starts_at is null)
       and now() >= e.starts_at + make_interval(days => greatest(1, public.setting_int('emergency.race_details_days', 2)))
    returning 1)
  select count(*)::integer from gone
$$;
revoke execute on function public.purge_event_emergency() from public, anon, authenticated;
select cron.schedule('purge-race-emergency-details', '13 * * * *', $$select public.purge_event_emergency()$$);
