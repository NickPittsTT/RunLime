-- Build 11, item 9 (owner messages 2026-12-23-02 and -03; design docs/phase-7/EMERGENCY-LINK.md): a web link that shows
-- where a runner is to anyone who has it. The link itself is never stored, only its SHA-256 hash.
insert into public.app_settings (key, value, is_public, description) values
  ('emergency_link.hours', '6', false, 'Hours an emergency link stays on unless it is stopped'),
  ('emergency_link.street_hours', '24', false, 'Hours the last known street stays readable after a link ended that nobody stopped')
on conflict (key) do nothing;

create table public.emergency_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  accuracy_m real check (accuracy_m >= 0),
  fixed_at timestamptz,
  street text check (char_length(street) <= 200),
  street_at timestamptz
);
create index emergency_links_owner_idx on public.emergency_links (owner_id);
create index emergency_links_expires_idx on public.emergency_links (expires_at);
alter table public.emergency_links enable row level security; -- no policies: only the functions below
revoke all on public.emergency_links from public, anon, authenticated;

-- A new link replaces the one that is on. One that already ended keeps its last street for its 24 hours.
create function public.open_emergency_link() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  -- 244 random bits from the database's secure generator
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_row public.emergency_links;
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Sign in to start an emergency link' using errcode = '42501';
  end if;
  delete from public.emergency_links where owner_id = auth.uid() and expires_at > now();
  insert into public.emergency_links (owner_id, token_hash, expires_at)
  values (auth.uid(), sha256(convert_to(v_token, 'UTF8')), now() + make_interval(hours => public.setting_int('emergency_link.hours', 6)))
  returning * into v_row;
  -- seconds and not a time: the phone counts them on its own clock, which may be wrong
  return jsonb_build_object('id', v_row.id, 'token', v_token, 'seconds', extract(epoch from v_row.expires_at - now())::integer);
end $$;

-- p_age: how old the position is, in seconds. The phone sends the age and not the time, so a phone whose clock is wrong
-- still gets through. The street comes only when it belongs to this position. False = the link is no longer on.
create function public.emergency_link_fix(p_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_age double precision, p_street text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_at timestamptz := now() - make_interval(secs => least(greatest(coalesce(p_age, 0), 0), 86400));
  v_street text := nullif(btrim(left(coalesce(p_street, ''), 200)), '');
begin
  perform 1 from public.emergency_links where id = p_id and owner_id = auth.uid() and expires_at > now() for update;
  if not found then return false; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Not a position' using errcode = '22023';
  end if;
  -- An older position never replaces a newer one.
  update public.emergency_links
     set lat = p_lat, lng = p_lng, accuracy_m = case when p_accuracy >= 0 then least(p_accuracy, 100000) end, fixed_at = v_at,
         street = coalesce(v_street, street), street_at = case when v_street is null then street_at else v_at end
   where id = p_id and (fixed_at is null or v_at >= fixed_at);
  return true;
end $$;

-- For the web page. Null for a wrong, stopped or finished link: nobody can tell which. After the end only the street and
-- its time, whether or not the tidy-up below has run yet.
create function public.read_emergency_link(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when l.expires_at > now()
    then jsonb_build_object('state', 'on', 'lat', l.lat, 'lng', l.lng, 'accuracy', l.accuracy_m, 'at', l.fixed_at, 'street', l.street, 'street_at', l.street_at, 'until', l.expires_at)
    else jsonb_build_object('state', 'ended', 'street', l.street, 'street_at', l.street_at, 'until', l.expires_at + make_interval(hours => public.setting_int('emergency_link.street_hours', 24))) end
    from public.emergency_links l
   where p_token ~ '^[0-9a-f]{64}$' and l.token_hash = sha256(convert_to(p_token, 'UTF8'))
     and (l.expires_at > now() or (l.street is not null and now() < l.expires_at + make_interval(hours => public.setting_int('emergency_link.street_hours', 24))))
$$;

-- Stop, also after the end ("Remove it now"). Only the owner's own link; asking twice is harmless.
create function public.close_emergency_link(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.emergency_links where owner_id = auth.uid() and id = p_id
$$;

create function public.tidy_emergency_links() returns void
language sql security definer set search_path = '' as $$
  delete from public.emergency_links
   where expires_at <= now() and (street is null or expires_at + make_interval(hours => public.setting_int('emergency_link.street_hours', 24)) <= now());
  update public.emergency_links set lat = null, lng = null, accuracy_m = null, fixed_at = null
   where expires_at <= now() and lat is not null;
$$;

revoke execute on function public.open_emergency_link(), public.emergency_link_fix(uuid, double precision, double precision, double precision, double precision, text),
  public.close_emergency_link(uuid), public.read_emergency_link(text), public.tidy_emergency_links() from public, anon, authenticated;
grant execute on function public.open_emergency_link(), public.emergency_link_fix(uuid, double precision, double precision, double precision, double precision, text),
  public.close_emergency_link(uuid) to authenticated;
grant execute on function public.read_emergency_link(text) to anon, authenticated;
select cron.schedule('tidy-emergency-links', '* * * * *', $$select public.tidy_emergency_links()$$);
