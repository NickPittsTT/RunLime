-- Slice 6.9: achievement badges, bragging rights only (owner -06; IR-002 dispositions §4.3).
-- Five badges: First Stride (first counted tracked run), Road Regular (N counted tracked runs), Century Club (N km of
-- counted tracked runs), Race Regular (N race check-ins), Long Run 21K (one counted tracked run of N km or more).
-- - Counted = passed the speed checks (counted, or approved after review). Typed-in times never count.
-- - Check-ins: every check-in that still exists (voided ones are deleted); admin-confirmed ('manual') ones count and are
--   labelled in the count the runner sees.
-- - Awarded and revoked on the server only, whenever runs or check-ins change; audit-logged with a reason.
-- - Thresholds in settings. No value, transfer or redemption; never ranked. Visibility follows account privacy (the
--   same rule as the race passport) and the runner can hide them. Plain text labels until approved artwork exists.
insert into public.app_settings (key, value, is_public, description) values
  ('badges.road_regular_runs', '10', true, 'Badge Road Regular: number of counted tracked runs.'),
  ('badges.century_km', '100', true, 'Badge Century Club: km of counted tracked runs in total.'),
  ('badges.race_regular_checkins', '10', true, 'Badge Race Regular: number of race check-ins.'),
  ('badges.long_run_km', '21.1', true, 'Badge Long Run 21K: one counted tracked run of at least this many km.')
on conflict (key) do nothing;

alter table public.profiles add column badges_hidden boolean not null default false;

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge text not null check (badge in ('first_stride', 'road_regular', 'century_club', 'race_regular', 'long_run_21k')),
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge)
);
alter table public.user_badges enable row level security;
-- No direct access: read through user_badges_for(); written only by refresh_badges().
create trigger audit_user_badges after insert or delete on public.user_badges
  for each row execute function audit.capture('', 'badge,awarded_at', 'user_id');

create function public.setting_num(p_key text, p_default numeric) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::numeric from public.app_settings where key = p_key), p_default)
$$;
revoke execute on function public.setting_num(text, numeric) from public, anon, authenticated;

-- Works out which badges a runner has earned now; awards new ones and revokes ones no longer earned.
create function public.refresh_badges(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_runs int;
  v_km numeric;
  v_long boolean;
  v_checkins int;
  v_earned text[];
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return;
  end if;
  select count(*), coalesce(sum(distance_m), 0) / 1000.0,
         coalesce(bool_or(distance_m >= public.setting_num('badges.long_run_km', 21.1) * 1000), false)
    into v_runs, v_km, v_long
    from public.runs where user_id = p_user and speed_status in ('counted', 'approved');
  select count(*) into v_checkins from public.check_ins where user_id = p_user;
  v_earned := array_remove(array[
    case when v_runs >= 1 then 'first_stride' end,
    case when v_runs >= public.setting_int('badges.road_regular_runs', 10) then 'road_regular' end,
    case when v_km >= public.setting_num('badges.century_km', 100) then 'century_club' end,
    case when v_checkins >= public.setting_int('badges.race_regular_checkins', 10) then 'race_regular' end,
    case when v_long then 'long_run_21k' end], null);
  if exists (select 1 from public.user_badges where user_id = p_user and badge <> all (v_earned)) then
    perform set_config('runlime.audit_reason', 'badge revoked: no longer earned (run excluded, deleted or check-in voided)', true);
    delete from public.user_badges where user_id = p_user and badge <> all (v_earned);
  end if;
  if exists (select 1 from unnest(v_earned) e where not exists (select 1 from public.user_badges where user_id = p_user and badge = e)) then
    perform set_config('runlime.audit_reason', 'badge awarded', true);
    insert into public.user_badges (user_id, badge) select p_user, e from unnest(v_earned) e on conflict do nothing;
  end if;
end $$;
revoke execute on function public.refresh_badges(uuid) from public, anon, authenticated;

create function public.badges_after_run_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.refresh_badges(old.user_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then
    perform public.refresh_badges(new.user_id);
  end if;
  return null;
end $$;
revoke execute on function public.badges_after_run_change() from public, anon, authenticated;
create trigger badges_runs after insert or delete or update of speed_status, distance_m, user_id on public.runs
  for each row execute function public.badges_after_run_change();
create trigger badges_check_ins after insert or delete on public.check_ins
  for each row execute function public.badges_after_run_change();

-- Badges another person (or you) can see. Your own come with progress; someone else's only if their account details
-- are visible to you (public, or you follow them) and they haven't hidden them.
create function public.user_badges_for(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me boolean := p_user = auth.uid();
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not v_me and (not public.can_see_details(p_user) or (select badges_hidden from public.profiles where id = p_user)) then
    return jsonb_build_object('visible', false, 'badges', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'visible', true,
    'hidden', case when v_me then (select badges_hidden from public.profiles where id = p_user) end,
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('badge', b.badge, 'awarded_at', b.awarded_at) order by b.awarded_at), '[]'::jsonb)
                 from public.user_badges b where b.user_id = p_user),
    'progress', case when v_me then jsonb_build_object(
        'counted_runs', (select count(*) from public.runs where user_id = p_user and speed_status in ('counted', 'approved')),
        'counted_km', (select round(coalesce(sum(distance_m), 0) / 1000.0, 1) from public.runs where user_id = p_user and speed_status in ('counted', 'approved')),
        'check_ins', (select count(*) from public.check_ins where user_id = p_user),
        'admin_confirmed_check_ins', (select count(*) from public.check_ins where user_id = p_user and status = 'manual'),
        'road_regular_runs', public.setting_int('badges.road_regular_runs', 10),
        'century_km', public.setting_num('badges.century_km', 100),
        'race_regular_checkins', public.setting_int('badges.race_regular_checkins', 10),
        'long_run_km', public.setting_num('badges.long_run_km', 21.1)) end);
end $$;
revoke execute on function public.user_badges_for(uuid) from public, anon;
grant execute on function public.user_badges_for(uuid) to authenticated;

create function public.set_badges_hidden(p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  update public.profiles set badges_hidden = coalesce(p_hidden, false) where id = auth.uid();
end $$;
revoke execute on function public.set_badges_hidden(boolean) from public, anon;
grant execute on function public.set_badges_hidden(boolean) to authenticated;

-- Existing runners get the badges they already earned.
do $$ declare r record; begin
  for r in select distinct user_id from public.runs union select distinct user_id from public.check_ins loop
    perform public.refresh_badges(r.user_id);
  end loop;
end $$;

-- Badges are in the data download.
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
                           from public.support_requests s where s.user_id = v_uid),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('badge', b.badge, 'awarded_at', b.awarded_at) order by b.awarded_at), '[]'::jsonb)
                 from public.user_badges b where b.user_id = v_uid)
  );
end;
$$;
