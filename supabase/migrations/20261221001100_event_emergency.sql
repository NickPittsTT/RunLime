-- 21-12: optional race-day emergency details (medical tent location, race emergency contact). They sit in their own
-- table and not on public.events because events are readable by everyone all year, and a contact's name and number are
-- somebody's personal details. The public sees them only on race day, through the function below.
create table public.event_emergency (
  event_id uuid primary key references public.events (id) on delete cascade,
  medical_tent text check (char_length(medical_tent) between 2 and 200),
  contact_name text check (char_length(contact_name) between 2 and 80),
  contact_phone text check (contact_phone ~ '^\+?[0-9][0-9 ()-]{1,24}$' and char_length(regexp_replace(contact_phone, '\D', '', 'g')) between 3 and 15),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  check (medical_tent is not null or contact_phone is not null),
  check (contact_name is null or contact_phone is not null)
);
create index event_emergency_updated_by_idx on public.event_emergency (updated_by);
alter table public.event_emergency enable row level security;
revoke all on public.event_emergency from anon, authenticated;
grant select (event_id, medical_tent, contact_name, contact_phone) on public.event_emergency to authenticated;
create policy "event team reads emergency details" on public.event_emergency for select to authenticated
  using (public.can_edit_event(event_id));

-- Empty boxes clear a value; all three empty removes the row.
create function public.save_event_emergency(p_event uuid, p_tent text, p_name text, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_tent text := nullif(btrim(coalesce(p_tent, '')), '');
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if auth.uid() is null or not public.has_profile() or not coalesce(public.can_edit_event(p_event), false)
     or not exists (select 1 from public.events where id = p_event) then
    raise exception 'You cannot edit this event' using errcode = '42501';
  end if;
  if v_tent is null and v_name is null and v_phone is null then
    delete from public.event_emergency where event_id = p_event;
    return;
  end if;
  if v_name is not null and v_phone is null then
    raise exception 'Add the emergency contact''s phone number' using errcode = '22023';
  end if;
  if char_length(v_tent) not between 2 and 200 then
    raise exception 'The medical tent location must be 2 to 200 characters' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'The contact name must be 2 to 80 characters' using errcode = '22023';
  end if;
  if v_phone is not null and (v_phone !~ '^\+?[0-9][0-9 ()-]{1,24}$' or char_length(regexp_replace(v_phone, '\D', '', 'g')) not between 3 and 15) then
    raise exception 'Check the emergency phone number' using errcode = '22023';
  end if;
  insert into public.event_emergency (event_id, medical_tent, contact_name, contact_phone, updated_by)
  values (p_event, v_tent, v_name, v_phone, auth.uid())
  on conflict (event_id) do update
     set medical_tent = excluded.medical_tent, contact_name = excluded.contact_name, contact_phone = excluded.contact_phone,
         updated_at = now(), updated_by = excluded.updated_by;
end $$;

-- What runners see: only a race that is on, only on its own calendar day (race time zone) or within 12 hours of the
-- start, so a late-night race still shows it after midnight. Null at any other time. Works without an account, because
-- the public race page shows it too. The event team reads its own row through the table at any time.
create function public.event_emergency_today(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event_id', e.id, 'name', e.name, 'medical_tent', m.medical_tent, 'contact_name', m.contact_name, 'contact_phone', m.contact_phone)
    from public.events e join public.event_emergency m on m.event_id = e.id
   where e.id = p_event
     and (e.status = 'published' or (e.status = 'postponed' and e.original_starts_at is not null))
     and ((e.starts_at at time zone e.timezone)::date = (now() at time zone e.timezone)::date
          or now() between e.starts_at and e.starts_at + interval '12 hours')
$$;

revoke execute on function public.save_event_emergency(uuid, text, text, text), public.event_emergency_today(uuid) from public, anon;
grant execute on function public.save_event_emergency(uuid, text, text, text) to authenticated;
grant execute on function public.event_emergency_today(uuid) to anon, authenticated;
