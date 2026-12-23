-- FA-14 (final audit; owner message 2026-12-23-02): the race contact on a phone must not outlive the window in which the
-- server shows it. The app keeps a copy for races without signal, so it now gets the end of that window: the end of the
-- race's own calendar day (race time zone) or 12 hours after the start, whichever is later. Who may read it, and when,
-- does not change. Older apps ignore the extra field.
create or replace function public.event_emergency_today(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event_id', e.id, 'name', e.name, 'medical_tent', m.medical_tent, 'contact_name', m.contact_name, 'contact_phone', m.contact_phone,
           'until', greatest(((e.starts_at at time zone e.timezone)::date + 1)::timestamp at time zone e.timezone, e.starts_at + interval '12 hours'))
    from public.events e join public.event_emergency m on m.event_id = e.id
   where e.id = p_event
     and (e.status = 'published' or (e.status = 'postponed' and e.original_starts_at is not null))
     and ((e.starts_at at time zone e.timezone)::date = (now() at time zone e.timezone)::date
          or now() between e.starts_at and e.starts_at + interval '12 hours')
$$;
revoke execute on function public.event_emergency_today(uuid) from public;
grant execute on function public.event_emergency_today(uuid) to anon, authenticated;
