-- IR-N01 and IR-N02 (independent review 2026-12-25-01; owner's approval 25 Dec 2026).
-- A postponement deletes check-ins (B4.4). After that, only the inbox notice "Check in again" still said who had been there:
-- a second new date reached nobody who had only checked in, and deleting the notice ended every later one.
-- Now a lasting record says who checked in to a race, or had asked for help checking in when it was postponed.
-- It is kept as long as the race and the account. Apps cannot read or change it; it is in the person's data copy.
create table public.race_checkin_people (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index race_checkin_people_user_idx on public.race_checkin_people (user_id);
alter table public.race_checkin_people enable row level security;
revoke all on public.race_checkin_people from anon, authenticated;

-- People from before this change: checked in now, help request closed by a postponement, or told to check in again.
insert into public.race_checkin_people (event_id, user_id)
select c.event_id, c.user_id from public.check_ins c
union
select h.event_id, h.user_id from public.checkin_help_requests h where h.status = 'voided' and h.decision_reason = 'race postponed'
union
select e.id, n.user_id from public.notifications n join public.events e on e.id::text = n.data ->> 'event_id'
 where n.kind = 'checkin_update' and n.title like 'Check in again: %'
on conflict do nothing;

create function public.keep_race_checkin_person() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.race_checkin_people (event_id, user_id) values (new.event_id, new.user_id) on conflict do nothing;
  return null;
end $$;
revoke execute on function public.keep_race_checkin_person() from public, anon, authenticated;
create trigger check_ins_keep_person after insert on public.check_ins for each row execute function public.keep_race_checkin_person();

-- As in 20261211000100, plus: the person whose help request is closed is kept too, and the notice has the reason, because it
-- is now the only one about this change (see notify_event_change below).
create or replace function public.void_checkins_on_postpone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prev text := current_setting('runlime.audit_reason', true);
  r record;
  v_reason text := coalesce(' Reason: ' || nullif(btrim(new.status_reason), ''), '');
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
    perform public.notify(r.user_id, 'checkin_update', 'Check in again: ' || new.name, v_body || v_reason, jsonb_build_object('event_id', new.id));
  end loop;
  for r in update public.checkin_help_requests
              set status = 'voided', decided_at = now(), decision_reason = 'race postponed'
            where event_id = new.id and status = 'pending' returning user_id loop
    insert into public.race_checkin_people (event_id, user_id) values (new.id, r.user_id) on conflict do nothing;
    perform public.notify(r.user_id, 'checkin_update', 'Check in again: ' || new.name,
      'The race was postponed, so your request for help checking in was closed. Check in again on the new date.' || v_reason,
      jsonb_build_object('event_id', new.id));
  end loop;
  perform set_config('runlime.audit_reason', coalesce(v_prev, ''), true);
  return null;
end $$;

-- As in 20261223000500, but people come from the record instead of the inbox text, for a postponement too, and nobody gets two
-- notices about one change. This trigger (events_notify_change) runs before events_void_checkins_on_postpone, in name order, so
-- the check-ins and open help requests that the other one is about to close, and tell about, are still there.
create or replace function public.notify_event_change() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_kind public.notification_kind; v_title text; v_body text; r record;
begin
  if new.status = 'postponed' and (old.status <> 'postponed' or new.starts_at is distinct from old.starts_at) then
    v_kind := 'race_postponed';
    v_title := new.name || case when new.original_starts_at is not null then ' is postponed to ' || public.fmt_event_time(new.starts_at, new.timezone)
                                else ' is postponed' end;
    v_body := case when new.original_starts_at is null then 'New date to be confirmed. ' else '' end || coalesce(new.status_reason, '');
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    v_kind := 'race_cancelled';
    v_title := new.name || ' is cancelled';
    v_body := coalesce(new.status_reason, '');
  elsif new.status = 'published' and old.status in ('postponed', 'cancelled') then
    v_kind := 'race_back_on';
    v_title := new.name || ' is back on: ' || public.fmt_event_time(new.starts_at, new.timezone);
    v_body := '';
  else
    return null;
  end if;
  for r in
    select w.user_id from (
      select p.user_id from public.rsvps p where p.event_id = new.id and p.status in ('going', 'maybe')
      union
      select c.user_id from public.check_ins c where c.event_id = new.id
      union
      select k.user_id from public.race_checkin_people k
       where k.event_id = new.id
         and not exists (select 1 from public.rsvps p where p.event_id = new.id and p.user_id = k.user_id and p.status = 'not_going')) w
     where v_kind <> 'race_postponed'
        or not (exists (select 1 from public.check_ins c where c.event_id = new.id and c.user_id = w.user_id)
                or exists (select 1 from public.checkin_help_requests h where h.event_id = new.id and h.user_id = w.user_id and h.status = 'pending'))
  loop
    perform public.notify(r.user_id, v_kind, v_title, v_body, jsonb_build_object('event_id', new.id));
  end loop;
  return null;
end;
$$;

alter function public.export_my_data() rename to export_my_data_before_checkin_people;
revoke execute on function public.export_my_data_before_checkin_people() from public, anon, authenticated;
create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return public.export_my_data_before_checkin_people() || jsonb_build_object(
    'race_change_notices_kept_for', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'since', k.created_at) order by k.created_at), '[]'::jsonb)
                                       from public.race_checkin_people k join public.events e on e.id = k.event_id where k.user_id = auth.uid()));
end $$;
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
