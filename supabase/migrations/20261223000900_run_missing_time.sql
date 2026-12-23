-- T-5 (owner's walk, 23 Dec 2026; message 2026-12-23-05): how long a run had no position, so the summary can say why Moving time
-- is shorter than Total time, also after the run is loaded from the server. null = not known (older runs and older apps).
alter table public.runs add column missing_seconds integer check (missing_seconds is null or missing_seconds >= 0);

-- upsert_run: from 20261221000600_run_route_breaks.sql, plus missing_seconds (checked; older apps send none).
create or replace function public.upsert_run(p_run jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := (p_run ->> 'id')::uuid;
  v_start timestamptz := (p_run ->> 'started_at')::timestamptz;
  v_end timestamptz := (p_run ->> 'ended_at')::timestamptz;
  v_dist int := (p_run ->> 'distance_m')::int;
  v_moving int := (p_run ->> 'moving_seconds')::int;
  v_elapsed int := (p_run ->> 'elapsed_seconds')::int;
  v_owner uuid;
  v_ci public.check_ins;
  v_times integer[];
  v_activity text := coalesce(nullif(p_run ->> 'activity_type', ''), 'run');
  v_breaks integer[];
  v_missing int := (p_run ->> 'missing_seconds')::int;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not public.has_feature('tracker') then
    raise exception 'The run tracker is not included in your plan' using errcode = '42501';
  end if;
  if v_id is null or v_start is null or v_end is null or v_end < v_start or v_start > now() + interval '10 minutes' then
    raise exception 'Run times are not valid' using errcode = '22023';
  end if;
  if v_dist is null or v_dist < 0 or v_dist > public.setting_int('runs.max_distance_km', 300) * 1000 then
    raise exception 'Run distance is not valid' using errcode = '22023';
  end if;
  if v_moving is null or v_elapsed is null or v_moving < 0 or v_elapsed < 0 or v_moving > extract(epoch from v_end - v_start) + 60 then
    raise exception 'Run duration is not valid' using errcode = '22023';
  end if;
  -- Point times (older apps send none): whole seconds from the start, never negative.
  if jsonb_typeof(p_run -> 'route_times_s') = 'array' then
    select array_agg(greatest(0, round(x::numeric))::int order by o) into v_times
      from jsonb_array_elements_text(p_run -> 'route_times_s') with ordinality as t(x, o);
  end if;
  -- IR-04: where a new line starts in the route (after a pause or a recording gap). Older apps send none (one line).
  if jsonb_typeof(p_run -> 'route_breaks') = 'array' then
    select array_agg(x::int order by o) into v_breaks
      from jsonb_array_elements_text(p_run -> 'route_breaks') with ordinality as t(x, o);
    if cardinality(v_breaks) > 10000
       or exists (select 1 from unnest(v_breaks) with ordinality as b(v, o)
                   where v < 1 or v >= coalesce((p_run ->> 'point_count')::int, 0)
                      or v <= coalesce(v_breaks[(o - 1)::int], 0)) then
      raise exception 'Route breaks are not valid' using errcode = '22023';
    end if;
  end if;
  if v_missing < 0 or v_missing > extract(epoch from v_end - v_start) + 60 then
    raise exception 'Run duration is not valid' using errcode = '22023';
  end if;
  if v_activity not in ('run', 'walk') then
    raise exception 'Activity type is not valid' using errcode = '22023';
  end if;
  select user_id into v_owner from public.runs where id = v_id;
  if v_owner is not null and v_owner <> v_uid then
    raise exception 'Run not found' using errcode = 'P0002';
  end if;
  -- The phone sends link_event_id when the runner chose on Start (owner A5.2): null = "don't link"; a race id =
  -- link to that race (still only if checked in and the run started inside its window). Older apps: automatic.
  select c.* into v_ci from public.check_ins c join public.events e on e.id = c.event_id
   where c.user_id = v_uid
     and (not (p_run ? 'link_event_id') or c.event_id = (p_run ->> 'link_event_id')::uuid)
     and v_start between e.starts_at - make_interval(mins => public.setting_int('checkin.window_before_min', 60))
                     and e.starts_at + make_interval(mins => public.setting_int('checkin.window_after_min', 180))
   order by abs(extract(epoch from v_start - e.starts_at)) limit 1;
  insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits,
                           steps, calories_est, calories_basis, route_polyline, route_times_s, route_breaks, missing_seconds, point_count, event_id, check_in_id, device_meta, activity_type)
  values (v_id, v_uid, v_start, v_end, v_dist, v_moving, v_elapsed, nullif((p_run ->> 'avg_pace_sec_per_km')::int, 0),
          coalesce(p_run -> 'splits', '[]'::jsonb), (p_run ->> 'steps')::int, (p_run ->> 'calories_est')::int, p_run ->> 'calories_basis',
          p_run ->> 'route_polyline', v_times, v_breaks, v_missing, coalesce((p_run ->> 'point_count')::int, 0), v_ci.event_id, v_ci.id,
          coalesce(p_run -> 'device_meta', '{}'::jsonb) - 'location' - 'email', v_activity)
  on conflict (id) do update set
    ended_at = excluded.ended_at, distance_m = excluded.distance_m, moving_seconds = excluded.moving_seconds,
    elapsed_seconds = excluded.elapsed_seconds, avg_pace_sec_per_km = excluded.avg_pace_sec_per_km, splits = excluded.splits,
    steps = excluded.steps, calories_est = excluded.calories_est, calories_basis = excluded.calories_basis,
    route_polyline = excluded.route_polyline, route_times_s = excluded.route_times_s, route_breaks = excluded.route_breaks, missing_seconds = excluded.missing_seconds, point_count = excluded.point_count, event_id = excluded.event_id,
    check_in_id = excluded.check_in_id, activity_type = excluded.activity_type, updated_at = now();
  return v_id;
end $$;


-- Data export: body from 20261221000600_run_route_breaks.sql, runs now include the time without a position (access unchanged).
create or replace function public.export_my_data_before_chat() returns jsonb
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
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'activity', r.activity_type, 'started_at', r.started_at, 'ended_at', r.ended_at, 'distance_m', r.distance_m,
                                                          'moving_seconds', r.moving_seconds, 'elapsed_seconds', r.elapsed_seconds, 'avg_pace_sec_per_km', r.avg_pace_sec_per_km,
                                                          'splits_sec', r.splits, 'steps', r.steps, 'calories_est', r.calories_est, 'calories_basis', r.calories_basis,
                                                          'race', e.name, 'route_polyline', r.route_polyline, 'route_times_s', to_jsonb(r.route_times_s), 'route_breaks', to_jsonb(r.route_breaks), 'missing_seconds', r.missing_seconds,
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
revoke execute on function public.export_my_data_before_chat() from public, anon, authenticated;
