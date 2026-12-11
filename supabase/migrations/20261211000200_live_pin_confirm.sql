-- Owner test P0.3 (message 2026-12-11-01): moving the start pin of a live race (published or postponed) clears
-- "The pin is on the start line" and "Pin checked", and the new position needs a "Confirm the new pin" step with both
-- ticks before it is saved; audit-logged. Until then check-in keeps using the old pin.
-- Drafts and races in review are unchanged: a move applies at once and clears the ticks (publishing needs them).

alter table public.events
  add column pending_start_lat double precision check (pending_start_lat is null or pending_start_lat between -90 and 90),
  add column pending_start_lng double precision check (pending_start_lng is null or pending_start_lng between -180 and 180),
  add column pending_pin_at timestamptz,
  add column pending_pin_by uuid references auth.users (id) on delete set null,
  add constraint events_pending_pin_pair check ((pending_start_lat is null) = (pending_start_lng is null));
comment on column public.events.pending_start_lat is
  'A new start pin for a live race, waiting for "Confirm the new pin" (both ticks). Check-in uses start_lat/lng until then.';

create or replace function public.clear_pin_confirmations() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.start_lat is distinct from old.start_lat or new.start_lng is distinct from old.start_lng then
    if current_setting('runlime.confirm_new_pin', true) = 'on' then
      -- confirm_new_event_pin: it sets both ticks in this same update.
      new.pending_start_lat := null; new.pending_start_lng := null; new.pending_pin_at := null; new.pending_pin_by := null;
      return new;
    end if;
    new.pin_start_line_at := null; new.pin_start_line_by := null;
    new.pin_checked_at := null; new.pin_checked_by := null;
    if old.status in ('published', 'postponed') then
      -- Live race: hold the new position; check-in keeps the old pin.
      new.pending_start_lat := new.start_lat; new.pending_start_lng := new.start_lng;
      new.pending_pin_at := now(); new.pending_pin_by := auth.uid();
      new.start_lat := old.start_lat; new.start_lng := old.start_lng;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.clear_pin_confirmations() from public, anon, authenticated;

-- "Confirm the new pin": both ticks are required ("The pin is on the start line" and "Pin checked"); "Pin checked"
-- is an MFA admin's tick, so the step is an admin action. Saves the new pin, records both ticks, re-tests failed
-- check-ins against it (existing trigger) and is audit-logged with a reason.
create function public.confirm_new_event_pin(p_event uuid, p_on_start_line boolean, p_pin_checked boolean) returns void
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
end $$;
revoke execute on function public.confirm_new_event_pin(uuid, boolean, boolean) from public, anon;
grant execute on function public.confirm_new_event_pin(uuid, boolean, boolean) to authenticated;

-- Keep the old pin: whoever can edit the race may drop a new pin that is waiting.
create function public.discard_new_event_pin(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_admin() or public.can_edit_event(p_event)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'New start pin discarded; the old pin stays', true);
  update public.events set pending_start_lat = null, pending_start_lng = null, pending_pin_at = null, pending_pin_by = null
   where id = p_event and pending_start_lat is not null;
  perform set_config('runlime.audit_reason', '', true);
end $$;
revoke execute on function public.discard_new_event_pin(uuid) from public, anon;
grant execute on function public.discard_new_event_pin(uuid) to authenticated;

-- The single ticks can't be given while a new pin is waiting.
create or replace function public.confirm_event_pin(p_event uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_e public.events;
begin
  select * into v_e from public.events where id = p_event;
  if not found then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  -- Live race with a new pin waiting: the ticks belong to "Confirm the new pin" (owner test P0.3).
  if v_e.pending_start_lat is not null then
    raise exception 'A new pin is waiting: confirm the new pin (both ticks) or keep the old pin' using errcode = '22023';
  end if;
  if p_kind = 'start_line' then
    if not (public.is_admin() or public.can_edit_event(p_event)) then
      raise exception 'Not allowed' using errcode = '42501';
    end if;
    update public.events set pin_start_line_at = now(), pin_start_line_by = auth.uid() where id = p_event;
  elsif p_kind = 'checked' then
    if not public.is_admin() then
      raise exception 'Admins only' using errcode = '42501';
    end if;
    update public.events set pin_checked_at = now(), pin_checked_by = auth.uid() where id = p_event;
    -- Reuse confirmed pins: save the venue.
    insert into public.venues (name, region_id, lat, lng, confirmed_by, from_event_id)
    values (v_e.venue_name, v_e.region_id, v_e.start_lat, v_e.start_lng, auth.uid(), p_event)
    on conflict (lower(btrim(name)), coalesce(region_id, '00000000-0000-0000-0000-000000000000'))
    do update set lat = excluded.lat, lng = excluded.lng, confirmed_by = excluded.confirmed_by, confirmed_at = now(), from_event_id = excluded.from_event_id;
  else
    raise exception 'Unknown confirmation' using errcode = '22023';
  end if;
end $$;

-- The audit log records pin moves and confirmations (positions and who ticked are not personal data; actors are aliased).
drop trigger audit_events on public.events;
create trigger audit_events after insert or update or delete on public.events
  for each row execute function audit.capture('id',
    'id,organisation_id,listing_source,slug,name,starts_at,original_starts_at,region_id,corporation_id,venue_name,status,status_reason,featured_until,fee_min,fee_max,walk_friendly,checkin_radius_m,published_at,duplicated_from_id,media_permission_at,start_lat,start_lng,pending_start_lat,pending_start_lng,pin_start_line_at,pin_checked_at', '');
