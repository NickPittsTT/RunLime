-- Owner message 2026-12-12-04, slice 6.23: sponsored finisher cards.
-- A sponsor slot (logo and one line) on finisher cards for a chosen race, set by an admin with the sponsor's and
-- organiser's permission recorded. OFF by default for everyone (`share.sponsored_cards_enabled`). No ad networks,
-- no tracking: the card is an image made on the phone; nothing is sent to the sponsor.
insert into public.app_settings (key, value, is_public, description) values
  ('share.sponsored_cards_enabled', 'false', true, 'Show sponsor slots on finisher cards (6.23). Off by default.')
on conflict (key) do nothing;

create table public.finisher_card_sponsors (
  event_id uuid primary key references public.events (id) on delete cascade,
  sponsor_name text not null check (char_length(btrim(sponsor_name)) between 1 and 60),
  line text check (line is null or char_length(line) <= 80),
  logo_path text check (logo_path is null or (char_length(logo_path) <= 200 and logo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$')),
  permission_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.finisher_card_sponsors enable row level security;

create trigger audit_finisher_card_sponsors after insert or update or delete on public.finisher_card_sponsors
  for each row execute function audit.capture('event_id', 'event_id,sponsor_name,line,logo_path,permission_at', '');

create function public.admin_set_finisher_sponsor(p_event uuid, p_name text, p_line text, p_logo_path text, p_permission boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if not coalesce(p_permission, false) then
    raise exception 'Tick that the sponsor and the organiser agreed to this' using errcode = '22023';
  end if;
  if public.has_blocked_words(coalesce(p_name, '') || ' ' || coalesce(p_line, '')) then
    raise exception 'The text contains words that aren''t allowed on RunLime' using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', 'Finisher-card sponsor set (permission recorded)', true);
  insert into public.finisher_card_sponsors (event_id, sponsor_name, line, logo_path, permission_at)
    values (p_event, btrim(p_name), nullif(btrim(coalesce(p_line, '')), ''), nullif(p_logo_path, ''), now())
  on conflict (event_id) do update set sponsor_name = excluded.sponsor_name, line = excluded.line,
    logo_path = excluded.logo_path, permission_at = excluded.permission_at;
end $$;
revoke execute on function public.admin_set_finisher_sponsor(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.admin_set_finisher_sponsor(uuid, text, text, text, boolean) to authenticated;

create function public.admin_clear_finisher_sponsor(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Finisher-card sponsor removed', true);
  delete from public.finisher_card_sponsors where event_id = p_event;
end $$;
revoke execute on function public.admin_clear_finisher_sponsor(uuid) from public, anon;
grant execute on function public.admin_clear_finisher_sponsor(uuid) to authenticated;

-- What a finisher card for this race shows: null while the switch is off or no sponsor is set.
-- p_admin_preview lets an admin see the slot while the switch is still off.
create function public.finisher_sponsor(p_event uuid, p_admin_preview boolean default false) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.sponsor_name, 'line', s.line, 'logo_path', s.logo_path)
    from public.finisher_card_sponsors s
   where s.event_id = p_event
     and (coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'share.sponsored_cards_enabled'), false)
          or (p_admin_preview and public.is_admin()))
$$;
revoke execute on function public.finisher_sponsor(uuid, boolean) from public, anon;
grant execute on function public.finisher_sponsor(uuid, boolean) to authenticated;
