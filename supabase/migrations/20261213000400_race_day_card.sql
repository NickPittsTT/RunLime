-- Owner message 2026-12-12-04, slice 6.12: race-day home card.
-- Today's race for the signed-in runner (Going, or already checked in), in the race's own time zone,
-- with the three steps: checked in, run linked to the race, and whether that run counts (finisher card).
create function public.my_race_day() returns jsonb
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
     and (e.starts_at at time zone e.timezone)::date = (now() at time zone e.timezone)::date
     and (exists (select 1 from public.rsvps v where v.event_id = e.id and v.user_id = auth.uid() and v.status = 'going')
          or exists (select 1 from public.check_ins c where c.event_id = e.id and c.user_id = auth.uid()))
   order by e.starts_at limit 1
$$;
revoke execute on function public.my_race_day() from public, anon;
grant execute on function public.my_race_day() to authenticated;
