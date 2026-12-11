-- Owner test B4.4 (11 Dec): after a race was postponed, the runner's check-in for the original date still counted
-- and check-in said "already checked in" on the new date.
-- Owner decision (message 2026-12-11-01): on postpone, check-ins and pending help requests for the original date are
-- voided; they stay in the audit log with reason "race postponed"; the runner is told; check-in reopens for the new
-- date's window. "Back on, on the original date" does NOT restore voided check-ins.

alter table public.checkin_help_requests drop constraint checkin_help_requests_status_check;
alter table public.checkin_help_requests add constraint checkin_help_requests_status_check
  check (status in ('pending', 'approved', 'declined', 'voided'));

create function public.void_checkins_on_postpone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prev text := current_setting('runlime.audit_reason', true);
  r record;
  v_body text;
begin
  perform set_config('runlime.audit_reason', 'race postponed', true);
  v_body := case when new.original_starts_at is not null and new.starts_at is distinct from old.starts_at
                 then 'The race was postponed to ' || public.fmt_event_time(new.starts_at, new.timezone)
                      || ', so your check-in for the earlier date no longer counts. Check in again on the new date.'
                 else 'The race was postponed, so your check-in for the original date no longer counts. Check in again on the new date.' end;
  -- Runs saved against a voided check-in no longer count for this race.
  update public.runs set event_id = null, check_in_id = null, updated_at = now()
   where check_in_id in (select id from public.check_ins where event_id = new.id);
  for r in delete from public.check_ins where event_id = new.id returning user_id loop
    perform public.notify(r.user_id, 'checkin_update', 'Check in again: ' || new.name, v_body, jsonb_build_object('event_id', new.id));
  end loop;
  for r in update public.checkin_help_requests
              set status = 'voided', decided_at = now(), decision_reason = 'race postponed'
            where event_id = new.id and status = 'pending' returning user_id loop
    perform public.notify(r.user_id, 'checkin_update', 'Check in again: ' || new.name,
      'The race was postponed, so your request for help checking in was closed. Check in again on the new date.',
      jsonb_build_object('event_id', new.id));
  end loop;
  perform set_config('runlime.audit_reason', coalesce(v_prev, ''), true);
  return null;
end $$;
revoke execute on function public.void_checkins_on_postpone() from public, anon, authenticated;

-- Postponed (from live), or the postponed date changed. Not on cancel or "back on".
create trigger events_void_checkins_on_postpone after update of status, starts_at on public.events
  for each row when (new.status = 'postponed' and (old.status <> 'postponed' or new.starts_at is distinct from old.starts_at))
  execute function public.void_checkins_on_postpone();

-- The race page ignores voided help requests (a request for the original date is closed; older app versions
-- only know pending/approved/declined).
create or replace function public.my_checkin_status(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_e public.events; v_c public.check_ins; v_help text;
begin
  select * into v_e from public.events where id = p_event;
  if not found then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  select * into v_c from public.check_ins where user_id = v_uid and event_id = p_event;
  select status into v_help from public.checkin_help_requests where user_id = v_uid and event_id = p_event and status <> 'voided' order by created_at desc limit 1;
  return jsonb_build_object(
    'checked_in', v_c.id is not null, 'checked_in_at', v_c.checked_in_at, 'check_in_status', v_c.status,
    'opens_at', v_e.starts_at - make_interval(mins => public.setting_int('checkin.window_before_min', 60)),
    'closes_at', v_e.starts_at + make_interval(mins => public.setting_int('checkin.window_after_min', 180)),
    'radius_m', coalesce(v_e.checkin_radius_m, public.setting_int('checkin.radius_m', 500)),
    'live', v_e.status = 'published' or (v_e.status = 'postponed' and v_e.original_starts_at is not null),
    'help_request', v_help);
end $$;
