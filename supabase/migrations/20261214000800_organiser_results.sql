-- Slice 6.21, owner message 2026-12-13-06 §1.4: verified organisers publish official results for their OWN events
-- (admins still can). Kept: the permission tick (organisers: "I have the right to publish these results"), opt-in
-- "This is me", audit log, removal on request (a single line, by an admin or the event's organiser), and a
-- "Report a result" link. Results are labelled "Official results from [organiser]".
-- The function names keep their admin_ prefix (the website already calls them); access is now can_publish_results.

alter table public.official_result_sets
  add column uploaded_by_role text not null default 'admin' check (uploaded_by_role in ('admin', 'organiser'));

-- Who may publish or remove results for a race: an admin (MFA), or a member of the VERIFIED organisation that owns
-- the event. Co-organisers invited to one event, and RunLime listings (no organisation), are admin-only.
create function public.can_publish_results(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or exists (select 1 from public.events e
                   join public.organisations o on o.id = e.organisation_id and o.status = 'verified'
                   join public.organisation_members m on m.organisation_id = o.id and m.user_id = auth.uid()
                  where e.id = p_event and e.listing_source = 'organiser')
$$;
revoke execute on function public.can_publish_results(uuid) from public, anon;
grant execute on function public.can_publish_results(uuid) to authenticated;

create or replace function public.admin_import_results(p_event uuid, p_rows jsonb, p_permission boolean, p_note text default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_n integer := coalesce(jsonb_array_length(p_rows), 0);
  v_admin boolean := public.is_admin();
begin
  if not exists (select 1 from public.events where id = p_event) then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  if not public.can_publish_results(p_event) then
    raise exception 'Only admins or this race''s verified organiser can publish its results' using errcode = '42501';
  end if;
  if not coalesce(p_permission, false) then
    raise exception 'Tick that you have the right to publish these results' using errcode = '22023';
  end if;
  if v_n < 1 or v_n > public.setting_int('results.max_rows', 5000) then
    raise exception 'The file must have between 1 and % results', public.setting_int('results.max_rows', 5000) using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason',
    case when v_admin then 'Official results uploaded by an admin (organiser permission recorded)'
         else 'Official results uploaded by the race''s organiser (right to publish confirmed)' end, true);
  delete from public.official_result_sets where event_id = p_event; -- a new upload replaces the old one (claims reset)
  insert into public.official_result_sets (event_id, permission_at, row_count, source_note, uploaded_by_role)
    values (p_event, now(), v_n, nullif(btrim(coalesce(p_note, '')), ''), case when v_admin then 'admin' else 'organiser' end);
  insert into public.official_results (event_id, place, bib, name, category, distance_label, time_s)
  select p_event,
         nullif(r ->> 'place', '')::int,
         nullif(btrim(r ->> 'bib'), ''),
         btrim(r ->> 'name'),
         nullif(btrim(r ->> 'category'), ''),
         nullif(btrim(r ->> 'distance'), ''),
         nullif(r ->> 'time_s', '')::int
    from jsonb_array_elements(p_rows) r;
  return v_n;
end $$;

create or replace function public.admin_remove_results(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_publish_results(p_event) then
    raise exception 'Only admins or this race''s verified organiser can remove its results' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Official results removed', true);
  delete from public.official_result_sets where event_id = p_event;
end $$;

-- Removal on request: one line (for example, a person asks for their name to be taken down). Audited on the set
-- (row count and reason; never the name). The last line removes the whole set.
create function public.remove_official_result(p_id uuid, p_reason text default 'Removed on request') returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_event uuid;
begin
  select event_id into v_event from public.official_results where id = p_id;
  if v_event is null then
    raise exception 'That result was not found' using errcode = 'P0002';
  end if;
  if not public.can_publish_results(v_event) then
    raise exception 'Only admins or this race''s verified organiser can remove a result' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Official result line removed: ' || left(coalesce(nullif(btrim(p_reason), ''), 'Removed on request'), 200), true);
  delete from public.official_results where id = p_id;
  if exists (select 1 from public.official_results where event_id = v_event) then
    update public.official_result_sets set row_count = row_count - 1 where event_id = v_event;
  else
    delete from public.official_result_sets where event_id = v_event;
  end if;
end $$;
revoke execute on function public.remove_official_result(uuid, text) from public, anon;
grant execute on function public.remove_official_result(uuid, text) to authenticated;

-- Public results, now with who they are from ("Official results from [organiser]"): the verified organisation's
-- name, else the admin's source note (RunLime listings), else null (the page says "the race organiser").
create or replace function public.event_results(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when s.event_id is null then null else jsonb_build_object(
    'imported_at', s.imported_at,
    'source_note', s.source_note,
    'from', coalesce(o.name, s.source_note),
    'can_manage', coalesce(public.can_publish_results(e.id), false),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'place', r.place, 'bib', r.bib, 'name', r.name, 'category', r.category,
                                          'distance', r.distance_label, 'time_s', r.time_s,
                                          'is_me', coalesce(r.claimed_by = auth.uid(), false))
                       order by r.place nulls last, r.time_s nulls last, r.name)
        from public.official_results r where r.event_id = s.event_id), '[]'::jsonb)) end
  from public.events e
  left join public.official_result_sets s on s.event_id = e.id
  left join public.organisations o on o.id = e.organisation_id and e.listing_source = 'organiser'
  where e.id = p_event and e.status in ('published', 'postponed', 'cancelled')
$$;

create or replace function public.submit_report(
  p_category public.report_category,
  p_target_kind public.report_target,
  p_target_user uuid default null,
  p_target_ref text default null,
  p_details text default ''
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ref text := nullif(btrim(coalesce(p_target_ref, '')), '');
  v_details text := btrim(coalesce(p_details, ''));
  v_target_user uuid := p_target_user;
  v_id uuid;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  perform public.check_rate_limit('report', public.setting_int('moderation.reports_per_hour', 10), interval '1 hour');
  if char_length(v_details) > 1000 then
    raise exception 'Please keep the details under 1,000 characters' using errcode = '22023';
  end if;
  if p_category in ('photo_of_me', 'child_identifiable') and p_target_kind <> 'photo' then
    raise exception 'That reason is only for photos' using errcode = '22023';
  end if;
  -- Photos and comments: the reported person is the owner/author, worked out here (never trusted from the phone).
  if p_target_kind = 'photo' then
    if v_ref is null or v_ref !~ '^[0-9a-f-]{36}$' or not public.can_view_photo(v_ref::uuid) then
      raise exception 'That photo was not found' using errcode = 'P0002';
    end if;
    select user_id into v_target_user from public.photos where id = v_ref::uuid;
  elsif p_target_kind = 'comment' then
    if v_ref is null or v_ref !~ '^[0-9a-f-]{36}$'
       or not exists (select 1 from public.photo_comments c where c.id = v_ref::uuid and public.can_view_photo(c.photo_id)) then
      raise exception 'That comment was not found' using errcode = 'P0002';
    end if;
    select user_id into v_target_user from public.photo_comments where id = v_ref::uuid;
  end if;
  -- Slice 6.21: an official results line (names may belong to people without a RunLime account: no target user).
  if p_target_kind = 'result' then
    if v_ref is null or v_ref !~ '^[0-9a-f-]{36}$'
       or not exists (select 1 from public.official_results r join public.events e on e.id = r.event_id
                       where r.id = v_ref::uuid and e.status in ('published', 'postponed', 'cancelled')) then
      raise exception 'That result was not found' using errcode = 'P0002';
    end if;
    v_target_user := null;
  end if;
  if p_target_kind in ('profile_photo', 'profile', 'photo', 'comment') then
    if v_target_user is null or not exists (select 1 from public.profiles where id = v_target_user) then
      raise exception 'That person was not found' using errcode = 'P0002';
    end if;
    if v_target_user = v_uid then
      raise exception 'You cannot report yourself' using errcode = '22023';
    end if;
  end if;
  if p_target_kind = 'profile_photo' then
    select avatar_path into v_ref from public.profiles where id = v_target_user;
    if v_ref is null then
      raise exception 'This person has no profile photo' using errcode = '22023';
    end if;
  end if;
  if p_target_kind = 'general' and char_length(v_details) < 10 then
    raise exception 'Please describe the concern in at least 10 characters' using errcode = '22023';
  end if;
  insert into public.reports (reporter_id, category, target_kind, target_user_id, target_ref, details)
  values (v_uid, p_category, p_target_kind,
          case when p_target_kind in ('profile_photo', 'profile', 'photo', 'comment') then v_target_user end, v_ref, v_details)
  returning id into v_id;
  -- Owner -03: these two reasons hide the photo at once, until an admin reviews it.
  if p_target_kind = 'photo' and p_category in ('photo_of_me', 'child_identifiable') then
    perform set_config('runlime.audit_reason', 'Hidden at once: ' || public.report_category_label(p_category), true);
    update public.photos set hidden_at = now(), hidden_reason = public.report_category_label(p_category)
     where id = v_ref::uuid and hidden_at is null;
  end if;
  return v_id;
end;
$$;

-- Moderation queue: what a "Report a result" points at (admins only), with the race to open for removal.
create function public.admin_result_line(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return (select jsonb_build_object('event_id', e.id, 'event_name', e.name, 'place', r.place, 'bib', r.bib, 'name', r.name, 'time_s', r.time_s)
            from public.official_results r join public.events e on e.id = r.event_id where r.id = p_id);
end $$;
revoke execute on function public.admin_result_line(uuid) from public, anon;
grant execute on function public.admin_result_line(uuid) to authenticated;
