-- Owner message 2026-12-12-04, slice 6.21: official results import.
-- An admin uploads the organiser's official timing sheet (CSV) for a race, only after ticking
-- "I have the organiser's permission to publish these results". Shown on the race page as "Official results",
-- kept apart from RunLime community times: they never count for leaderboards, badges or personal bests.
-- Matching to RunLime accounts is opt-in only: a runner taps "This is me" on their own line (and can undo it).

insert into public.app_settings (key, value, is_public, description) values
  ('results.max_rows', '5000', false, 'Most rows accepted in one official results upload (6.21)')
on conflict (key) do nothing;

create table public.official_result_sets (
  event_id uuid primary key references public.events (id) on delete cascade,
  permission_at timestamptz not null,
  imported_at timestamptz not null default now(),
  row_count integer not null check (row_count between 1 and 20000),
  source_note text check (source_note is null or char_length(source_note) <= 200)
);
alter table public.official_result_sets enable row level security;

create table public.official_results (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.official_result_sets (event_id) on delete cascade,
  place integer check (place is null or place between 1 and 100000),
  bib text check (bib is null or char_length(bib) <= 20),
  name text not null check (char_length(name) between 1 and 100),
  category text check (category is null or char_length(category) <= 40),
  distance_label text check (distance_label is null or char_length(distance_label) <= 20),
  time_s integer check (time_s is null or time_s between 1 and 172800),
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz
);
alter table public.official_results enable row level security;
create index official_results_event_idx on public.official_results (event_id, place);
create unique index official_results_one_claim_per_race on public.official_results (event_id, claimed_by) where claimed_by is not null;

-- Uploads and removals are admin actions: audited (counts and dates only, never names).
create trigger audit_official_result_sets after insert or update or delete on public.official_result_sets
  for each row execute function audit.capture('event_id', 'event_id,permission_at,imported_at,row_count', '');

create function public.admin_import_results(p_event uuid, p_rows jsonb, p_permission boolean, p_note text default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_n integer := coalesce(jsonb_array_length(p_rows), 0);
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if not coalesce(p_permission, false) then
    raise exception 'Tick that you have the organiser''s permission to publish these results' using errcode = '22023';
  end if;
  if not exists (select 1 from public.events where id = p_event) then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  if v_n < 1 or v_n > public.setting_int('results.max_rows', 5000) then
    raise exception 'The file must have between 1 and % results', public.setting_int('results.max_rows', 5000) using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', 'Official results uploaded (organiser permission recorded)', true);
  delete from public.official_result_sets where event_id = p_event; -- a new upload replaces the old one (claims reset)
  insert into public.official_result_sets (event_id, permission_at, row_count, source_note)
    values (p_event, now(), v_n, nullif(btrim(coalesce(p_note, '')), ''));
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
revoke execute on function public.admin_import_results(uuid, jsonb, boolean, text) from public, anon;
grant execute on function public.admin_import_results(uuid, jsonb, boolean, text) to authenticated;

create function public.admin_remove_results(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Official results removed', true);
  delete from public.official_result_sets where event_id = p_event;
end $$;
revoke execute on function public.admin_remove_results(uuid) from public, anon;
grant execute on function public.admin_remove_results(uuid) to authenticated;

-- Public: the official results of a listed race. Never says which RunLime account claimed a line,
-- except "is_me" for the signed-in caller's own line.
create function public.event_results(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when s.event_id is null then null else jsonb_build_object(
    'imported_at', s.imported_at,
    'source_note', s.source_note,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'place', r.place, 'bib', r.bib, 'name', r.name, 'category', r.category,
                                          'distance', r.distance_label, 'time_s', r.time_s,
                                          'is_me', coalesce(r.claimed_by = auth.uid(), false))
                       order by r.place nulls last, r.time_s nulls last, r.name)
        from public.official_results r where r.event_id = s.event_id), '[]'::jsonb)) end
  from public.events e left join public.official_result_sets s on s.event_id = e.id
  where e.id = p_event and e.status in ('published', 'postponed', 'cancelled')
$$;
revoke execute on function public.event_results(uuid) from public;
grant execute on function public.event_results(uuid) to anon, authenticated;

-- Opt-in matching: "This is me" (one line per race) and undo.
create function public.claim_result(p_result uuid, p_claim boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row public.official_results;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select * into v_row from public.official_results where id = p_result;
  if v_row.id is null then
    raise exception 'Result not found' using errcode = 'P0002';
  end if;
  if p_claim then
    if v_row.claimed_by is not null and v_row.claimed_by <> v_uid then
      raise exception 'Someone else has already said this result is theirs. Contact support if it is yours.' using errcode = '23505';
    end if;
    update public.official_results set claimed_by = null, claimed_at = null
     where event_id = v_row.event_id and claimed_by = v_uid and id <> p_result;
    update public.official_results set claimed_by = v_uid, claimed_at = now() where id = p_result;
  else
    update public.official_results set claimed_by = null, claimed_at = null where id = p_result and claimed_by = v_uid;
  end if;
end $$;
revoke execute on function public.claim_result(uuid, boolean) from public, anon;
grant execute on function public.claim_result(uuid, boolean) to authenticated;

-- Data export includes claimed official results (6.21).
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'generated_at', now(),
    'account', (select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                                          'sign_in_methods', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb))
                  from auth.users u where u.id = v_uid),
    'profile', (select to_jsonb(p) - 'id' from public.profiles p where p.id = v_uid),
    'home_area', (select r.name from public.profiles p join public.regions r on r.id = p.home_region_id where p.id = v_uid),
    'preferences', (select jsonb_build_object(
                      'areas', (select coalesce(jsonb_agg(r.name order by r.name), '[]'::jsonb) from public.regions r where r.id = any (up.region_ids)),
                      'distances_km', to_jsonb(up.distance_km), 'onboarded_at', up.onboarded_at, 'updated_at', up.updated_at)
                      from public.user_preferences up where up.user_id = v_uid),
    'roles', (select coalesce(jsonb_agg(r.role), '[]'::jsonb) from public.user_roles r where r.user_id = v_uid),
    'consents', (select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'version', c.version, 'granted_at', c.granted_at, 'revoked_at', c.revoked_at)
                                           order by c.granted_at), '[]'::jsonb) from public.consents c where c.user_id = v_uid),
    'clubs', (select coalesce(jsonb_agg(jsonb_build_object('club', cl.name, 'status', m.status, 'role', m.role, 'primary', m.is_primary,
                                                           'requested_at', m.requested_at, 'approved_at', m.approved_at)), '[]'::jsonb)
                from public.club_members m join public.clubs cl on cl.id = m.club_id where m.user_id = v_uid),
    'club_requests', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'status', q.status, 'sent_at', q.created_at, 'note', q.review_note)), '[]'::jsonb)
                        from public.club_requests q where q.requester_id = v_uid),
    'organisations', (select coalesce(jsonb_agg(jsonb_build_object('name', o.name, 'role', m.role, 'status', o.status)), '[]'::jsonb)
                        from public.organisation_members m join public.organisations o on o.id = m.organisation_id where m.user_id = v_uid),
    'reports_sent', (select coalesce(jsonb_agg(jsonb_build_object('category', r.category, 'about', r.target_kind, 'details', r.details,
                                                                  'sent_at', r.created_at, 'status', r.status) order by r.created_at), '[]'::jsonb)
                       from public.reports r where r.reporter_id = v_uid),
    'rsvps', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'starts_at', e.starts_at, 'status', r.status, 'adults', r.adults,
                                                           'children', r.children, 'updated_at', r.updated_at) order by e.starts_at), '[]'::jsonb)
                from public.rsvps r join public.events e on e.id = r.event_id where r.user_id = v_uid),
    'following', (select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'status', f.status, 'since', f.created_at)), '[]'::jsonb)
                    from public.follows f join public.profiles p on p.id = f.followee_id where f.follower_id = v_uid),
    'followers', (select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'status', f.status, 'since', f.created_at)), '[]'::jsonb)
                    from public.follows f join public.profiles p on p.id = f.follower_id where f.followee_id = v_uid),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'since', b.created_at)), '[]'::jsonb)
                  from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = v_uid),
    'notifications', (select coalesce(jsonb_agg(jsonb_build_object('type', n.kind, 'title', n.title, 'body', n.body, 'sent_at', n.created_at, 'read_at', n.read_at)
                                               order by n.created_at), '[]'::jsonb) from public.notifications n where n.user_id = v_uid),
    'notification_settings', (select to_jsonb(s) - 'user_id' from public.notification_settings s where s.user_id = v_uid),
    'push_devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', t.platform, 'registered_at', t.created_at, 'last_seen_at', t.last_seen_at)), '[]'::jsonb)
                       from public.push_tokens t where t.user_id = v_uid),
    'check_ins', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'starts_at', e.starts_at, 'checked_in_at', c.checked_in_at,
                                                               'how', c.status, 'location_3dp', case when c.lat is null then null else c.lat || ',' || c.lng end,
                                                               'accuracy_m', c.accuracy_m, 'distance_m', c.distance_m) order by c.checked_in_at), '[]'::jsonb)
                    from public.check_ins c join public.events e on e.id = c.event_id where c.user_id = v_uid),
    'checkin_attempts', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'at', a.created_at, 'result', a.reason,
                                                                      'location_3dp', a.lat || ',' || a.lng, 'accuracy_m', a.accuracy_m, 'distance_m', a.distance_m)
                                                   order by a.created_at), '[]'::jsonb)
                           from public.checkin_attempts a join public.events e on e.id = a.event_id where a.user_id = v_uid),
    'checkin_help_requests', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'note', h.note, 'status', h.status, 'sent_at', h.created_at,
                                                                           'decision', h.decision_reason) order by h.created_at), '[]'::jsonb)
                                from public.checkin_help_requests h join public.events e on e.id = h.event_id where h.user_id = v_uid),
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'started_at', r.started_at, 'ended_at', r.ended_at, 'distance_m', r.distance_m,
                                                          'moving_seconds', r.moving_seconds, 'elapsed_seconds', r.elapsed_seconds, 'avg_pace_sec_per_km', r.avg_pace_sec_per_km,
                                                          'splits_sec', r.splits, 'steps', r.steps, 'calories_est', r.calories_est, 'calories_basis', r.calories_basis,
                                                          'race', e.name, 'route_polyline', r.route_polyline, 'route_times_s', to_jsonb(r.route_times_s),
                                                          'speed_check', r.speed_status, 'speed_reviewed_at', r.speed_reviewed_at,
                                                          'speed_review_note', r.speed_review_note, 'shoes', sh.name) order by r.started_at), '[]'::jsonb)
               from public.runs r left join public.events e on e.id = r.event_id left join public.shoes sh on sh.id = r.shoe_id where r.user_id = v_uid),
    -- Phase 6 (6.1, 6.2, 6.7).
    'verified_runner', (select jsonb_build_object('verified_at', v.verified_at, 'note', v.note)
                          from public.verified_runners v where v.user_id = v_uid),
    'community_times', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'starts_at', e.starts_at, 'distance_km', t.distance_km,
                                                                     'source', t.source, 'time_seconds', t.time_seconds, 'splits_sec', t.splits,
                                                                     'speed_check', t.speed_status, 'speed_reviewed_at', t.speed_reviewed_at,
                                                                     'speed_review_note', t.speed_review_note, 'shared_at', t.created_at)
                                                  order by t.created_at), '[]'::jsonb)
                          from public.community_times t join public.events e on e.id = t.event_id where t.user_id = v_uid),
    -- Own photos with like/comment counts (other people's comments are their data, so counts only).
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'race', e.name, 'caption', p.caption, 'width', p.width, 'height', p.height,
                                                            'comments_enabled', p.comments_enabled, 'statement_version', p.disclaimer_version,
                                                            'statement_ticked_at', p.disclaimer_at, 'hidden_at', p.hidden_at, 'hidden_reason', p.hidden_reason,
                                                            'posted_at', p.created_at, 'deleted_automatically_at', p.expires_at, 'file', p.path,
                                                            'likes', (select count(*) from public.photo_likes l where l.photo_id = p.id),
                                                            'comments', (select count(*) from public.photo_comments c where c.photo_id = p.id))
                                         order by p.created_at), '[]'::jsonb)
                 from public.photos p left join public.events e on e.id = p.event_id where p.user_id = v_uid),
    'photo_comments_written', (select coalesce(jsonb_agg(jsonb_build_object('photo_id', c.photo_id, 'comment', c.body, 'written_at', c.created_at)
                                                         order by c.created_at), '[]'::jsonb)
                                 from public.photo_comments c where c.user_id = v_uid),
    'photo_likes_given', (select coalesce(jsonb_agg(jsonb_build_object('photo_id', l.photo_id, 'liked_at', l.created_at) order by l.created_at), '[]'::jsonb)
                            from public.photo_likes l where l.user_id = v_uid),
    'support_requests', (select coalesce(jsonb_agg(jsonb_build_object('topic', s.topic, 'message', s.message, 'status', s.status,
                                                                      'sent_at', s.created_at, 'closed_at', s.closed_at, 'note', s.admin_note)
                                                   order by s.created_at), '[]'::jsonb)
                           from public.support_requests s where s.user_id = v_uid),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('badge', b.badge, 'awarded_at', b.awarded_at) order by b.awarded_at), '[]'::jsonb)
                 from public.user_badges b where b.user_id = v_uid),
    -- Slice 6.17
    'shoes', (select coalesce(jsonb_agg(jsonb_build_object('name', sh.name, 'is_default', sh.is_default, 'km_before_runlime', sh.start_km,
                                                           'reminder_km', sh.reminder_km, 'retired_at', sh.retired_at, 'added_at', sh.created_at)
                                        order by sh.created_at), '[]'::jsonb)
                from public.shoes sh where sh.user_id = v_uid),
    -- Slice 6.21: official results you said are yours
    'official_results_claimed', (select coalesce(jsonb_agg(jsonb_build_object('race', e.name, 'place', r.place, 'bib', r.bib, 'name_on_results', r.name,
                                                                              'time_s', r.time_s, 'claimed_at', r.claimed_at) order by r.claimed_at), '[]'::jsonb)
                                   from public.official_results r join public.events e on e.id = r.event_id where r.claimed_by = v_uid)
  );
end;
$$;

