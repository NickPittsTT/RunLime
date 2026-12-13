-- External review T7 (owner message 2026-12-12-03 §2e): no placeholder stats. The race passport returned a fixed 0 for
-- races attended and km since Phase 3 ("fill in with GPS check-ins (Phase 4) and run tracking (Phase 5)"). Now:
-- races attended = the person's GPS check-ins (check-ins voided by a postponement are deleted, so they don't count);
-- total km = the sum of their tracked runs, one decimal. Only totals: no run, route, time or date is shown. Visible
-- to the same people as before (themselves, public accounts, accepted followers).
create or replace function public.profile_passport(p_user uuid) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.can_see_details(p_user) then
    raise exception 'This account is private' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'races_attended', (select count(distinct c.event_id) from public.check_ins c where c.user_id = p_user),
    'total_km', (select round(coalesce(sum(r.distance_m), 0) / 1000.0, 1) from public.runs r where r.user_id = p_user),
    'attending', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'starts_at', e.starts_at, 'timezone', e.timezone,
                                                               'status', e.status, 'venue_name', e.venue_name) order by e.starts_at), '[]'::jsonb)
                    from public.rsvps r join public.events e on e.id = r.event_id
                   where r.user_id = p_user and r.status = 'going' and e.status in ('published', 'postponed')
                     and e.starts_at > now() - interval '6 hours')
  );
end;
$$;
