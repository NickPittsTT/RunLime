-- B13 (message 2026-12-12-03 §2f): "Confirm the new pin" saved the race's new start pin but not the saved venue, so
-- Venue Search kept offering the old coordinates. It now updates the venue exactly as "Pin checked" does
-- (confirm_event_pin). A race without a usable venue name is confirmed as before, with no venue row.
create or replace function public.confirm_new_event_pin(p_event uuid, p_on_start_line boolean, p_pin_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_e public.events;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select * into v_e from public.events where id = p_event for update;
  if not found then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  if v_e.pending_start_lat is null then
    raise exception 'There is no new pin to confirm' using errcode = '22023';
  end if;
  if not coalesce(p_on_start_line, false) or not coalesce(p_pin_checked, false) then
    raise exception 'Tick both "The pin is on the start line" and "Pin checked" to confirm the new pin' using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', 'New start pin confirmed (both ticks)', true);
  perform set_config('runlime.confirm_new_pin', 'on', true);
  update public.events
     set start_lat = v_e.pending_start_lat, start_lng = v_e.pending_start_lng,
         pin_start_line_at = now(), pin_start_line_by = auth.uid(), pin_checked_at = now(), pin_checked_by = auth.uid()
   where id = p_event;
  perform set_config('runlime.confirm_new_pin', '', true);
  perform set_config('runlime.audit_reason', '', true);
  -- Reuse confirmed pins: save the venue with the new position (same upsert as confirm_event_pin 'checked').
  if char_length(btrim(coalesce(v_e.venue_name, ''))) between 2 and 120 then
    insert into public.venues (name, region_id, lat, lng, confirmed_by, from_event_id)
    values (v_e.venue_name, v_e.region_id, v_e.pending_start_lat, v_e.pending_start_lng, auth.uid(), p_event)
    on conflict (lower(btrim(name)), coalesce(region_id, '00000000-0000-0000-0000-000000000000'))
    do update set lat = excluded.lat, lng = excluded.lng, confirmed_by = excluded.confirmed_by, confirmed_at = now(), from_event_id = excluded.from_event_id;
  end if;
end $$;
revoke execute on function public.confirm_new_event_pin(uuid, boolean, boolean) from public, anon;
grant execute on function public.confirm_new_event_pin(uuid, boolean, boolean) to authenticated;
