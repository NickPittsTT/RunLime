-- T-1 (owner test F3, 23 Dec): someone who checked in to a race without answering "Going" got "Check in again" when it
-- was postponed, then nothing on the phone when it was back on or cancelled: those notices went only to people who had
-- answered Going or Maybe.
-- Now "back on" and "cancelled" also go to people who are checked in, and to people whose check-in for this race was
-- closed by a postponement. "Postponed" is unchanged: checked-in people already get "Check in again", which says it.
-- Someone who answered "Not going" and isn't checked in still hears nothing. The "race changes" setting still switches these off.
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
    select p.user_id from public.rsvps p where p.event_id = new.id and p.status in ('going', 'maybe')
    union
    select c.user_id from public.check_ins c where c.event_id = new.id and v_kind <> 'race_postponed'
    union
    -- A postponement deletes check-ins; its "Check in again" notice is what still names the person.
    select n.user_id from public.notifications n
     where v_kind <> 'race_postponed' and n.kind = 'checkin_update' and n.data ->> 'event_id' = new.id::text and n.title like 'Check in again: %'
       and not exists (select 1 from public.rsvps p where p.event_id = new.id and p.user_id = n.user_id and p.status = 'not_going')
  loop
    perform public.notify(r.user_id, v_kind, v_title, v_body, jsonb_build_object('event_id', new.id));
  end loop;
  return null;
end;
$$;
revoke execute on function public.notify_event_change() from public, anon, authenticated;
