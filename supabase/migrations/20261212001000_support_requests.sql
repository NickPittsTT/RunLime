-- Slice 6.0 (D12): in-app support form. Pilot feedback, problems and questions reach the admins in the console,
-- with an in-app alert. Signed-in adults only; limited per day (setting). Account deletion removes the person's requests.
insert into public.app_settings (key, value, is_public, description) values
  ('support.daily_limit', '10', true, 'Support form: most requests one person can send in 24 hours.'),
  ('support.reply_days', '2', true, 'Support form: working days within which we aim to reply (shown in the app).')
on conflict (key) do nothing;

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  topic text not null check (topic in ('feedback', 'problem', 'question', 'other')),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  app_version text check (app_version is null or char_length(app_version) <= 40),
  platform text check (platform is null or platform in ('android', 'ios', 'web')),
  status text not null default 'open' check (status in ('open', 'closed')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index support_requests_open_idx on public.support_requests (created_at) where status = 'open';
create index support_requests_user_idx on public.support_requests (user_id, created_at);
alter table public.support_requests enable row level security;
-- No direct access: sending, listing and closing go through the functions below.

create trigger audit_support_requests after update on public.support_requests
  for each row when (old.status is distinct from new.status)
  execute function audit.capture('id', 'id,topic,status,closed_at,created_at', 'user_id');

create function public.submit_support_request(p_topic text, p_message text, p_app_version text default null, p_platform text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_site text := (select value #>> '{}' from public.app_settings where key = 'legal.website');
  r record;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_topic is null or p_topic not in ('feedback', 'problem', 'question', 'other') then
    raise exception 'Choose what your message is about.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) < 5 then
    raise exception 'Please write a little more (at least 5 characters).' using errcode = '22023';
  end if;
  if (select count(*) from public.support_requests where user_id = v_uid and created_at > now() - interval '24 hours')
       >= public.setting_int('support.daily_limit', 10) then
    raise exception 'You''ve sent a lot of messages today. Please try again tomorrow.' using errcode = '54000';
  end if;
  insert into public.support_requests (user_id, topic, message, app_version, platform)
  values (v_uid, p_topic, left(btrim(p_message), 2000), left(p_app_version, 40),
          case when p_platform in ('android', 'ios', 'web') then p_platform end)
  returning id into v_id;
  for r in select distinct user_id from public.user_roles where role in ('super_admin', 'platform_admin') loop
    perform public.notify(r.user_id, 'support_request', 'New support message: ' || p_topic,
      'Read it in the admin console (Support).',
      jsonb_build_object('support_id', v_id, 'url', case when v_site is not null then rtrim(v_site, '/') || '/admin/support' end));
  end loop;
  return v_id;
end $$;
revoke execute on function public.submit_support_request(text, text, text, text) from public, anon;
grant execute on function public.submit_support_request(text, text, text, text) to authenticated;

-- The person's own requests (so the app can show "sent" and the reply status).
create function public.my_support_requests() returns table (id uuid, topic text, message text, status text, created_at timestamptz, closed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.topic, s.message, s.status, s.created_at, s.closed_at
  from public.support_requests s where s.user_id = auth.uid() order by s.created_at desc limit 50
$$;
revoke execute on function public.my_support_requests() from public, anon;
grant execute on function public.my_support_requests() to authenticated;

-- Admin console (MFA required through is_admin()).
create function public.admin_support_requests(p_status text default 'open')
returns table (id uuid, user_id uuid, display_name text, topic text, message text, app_version text, platform text,
               status text, admin_note text, created_at timestamptz, closed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select s.id, s.user_id, p.display_name, s.topic, s.message, s.app_version, s.platform, s.status, s.admin_note, s.created_at, s.closed_at
    from public.support_requests s join public.profiles p on p.id = s.user_id
    where p_status is null or s.status = p_status
    order by s.created_at desc limit 200;
end $$;
revoke execute on function public.admin_support_requests(text) from public, anon;
grant execute on function public.admin_support_requests(text) to authenticated;

create function public.admin_support_open_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return (select count(*)::int from public.support_requests where status = 'open');
end $$;
revoke execute on function public.admin_support_open_count() from public, anon;
grant execute on function public.admin_support_open_count() to authenticated;

create function public.admin_close_support_request(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  update public.support_requests
     set status = 'closed', closed_at = now(), closed_by = auth.uid(), admin_note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
   where id = p_id and status = 'open';
  if not found then
    raise exception 'Not found or already closed' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.admin_close_support_request(uuid, text) from public, anon;
grant execute on function public.admin_close_support_request(uuid, text) to authenticated;

-- Support requests are in the data download (including the admin's closing note).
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
                                                          'race', e.name, 'route_polyline', r.route_polyline,
                                                          'speed_check', r.speed_status, 'speed_reviewed_at', r.speed_reviewed_at,
                                                          'speed_review_note', r.speed_review_note) order by r.started_at), '[]'::jsonb)
               from public.runs r left join public.events e on e.id = r.event_id where r.user_id = v_uid),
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
                           from public.support_requests s where s.user_id = v_uid)
  );
end;
$$;
