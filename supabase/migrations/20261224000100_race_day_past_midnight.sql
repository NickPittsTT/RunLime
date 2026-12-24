-- Independent review 2026-12-24-01, finding 1 (owner's approval 24 Dec 2026): a race that runs past midnight. This is the
-- app's daily choice (race-day card on Home, and the Emergency screen when no race is chosen and the run has none). It went by
-- calendar day alone, so at 00:00 the race and its medical tent and contact were gone, or the next day's race took their place,
-- while event_emergency_today still gave them for 12 hours after the start. Now both use the same window. The earliest start
-- still comes first, so a race inside its window is not replaced by a later one, with one exception (owner, 24 Dec 2026): a race
-- the runner has checked in to comes first, the latest start first, because check-in is made at the start area. At exactly 12 hours it is over, as on the
-- phone (FA-14). Who may see it does not change.
create or replace function public.my_race_day() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'event_id', e.id, 'name', e.name, 'starts_at', e.starts_at, 'timezone', e.timezone,
           'opens_at', e.starts_at - make_interval(mins => public.setting_int('checkin.window_before_min', 60)),
           'closes_at', e.starts_at + make_interval(mins => public.setting_int('checkin.window_after_min', 180)),
           'checked_in', exists (select 1 from public.check_ins c where c.event_id = e.id and c.user_id = auth.uid()),
           'run_id', r.id,
           'run_counts', coalesce(r.speed_status in ('counted', 'approved'), false))
    from public.events e
    left join lateral (
      select x.id, x.speed_status from public.runs x
       where x.event_id = e.id and x.user_id = auth.uid()
       order by x.started_at desc limit 1) r on true
   where e.status = 'published'
     and ((e.starts_at at time zone e.timezone)::date = (now() at time zone e.timezone)::date
          or (e.starts_at <= now() and now() < e.starts_at + interval '12 hours'))
     and (exists (select 1 from public.rsvps v where v.event_id = e.id and v.user_id = auth.uid() and v.status = 'going')
          or exists (select 1 from public.check_ins c where c.event_id = e.id and c.user_id = auth.uid()))
   order by case when exists (select 1 from public.check_ins c where c.event_id = e.id and c.user_id = auth.uid()) then e.starts_at end desc nulls last,
            e.starts_at
   limit 1
$$;
