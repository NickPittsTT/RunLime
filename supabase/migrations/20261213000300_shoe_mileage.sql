-- Owner message 2026-12-12-04, slice 6.17: shoe mileage. Runners add shoes, pick a default pair, and every tracked
-- run adds its distance to the shoes it was run in (the default pair unless changed). A reminder shows once the shoes
-- reach the distance the runner picked (default from the setting shoes.default_reminder_km, 600 km). Private to the
-- runner; in "Download my data"; deleted with the account.

insert into public.app_settings (key, value, is_public, description) values
  ('shoes.default_reminder_km', '600', true, 'Shoe mileage: the reminder distance a new pair starts with (the runner can change it).'),
  ('shoes.max_per_person', '20', true, 'Shoe mileage: how many pairs one runner can keep.')
on conflict (key) do nothing;

create table public.shoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  is_default boolean not null default false,
  start_km numeric(7,1) not null default 0 check (start_km between 0 and 10000),
  reminder_km integer not null check (reminder_km between 50 and 5000),
  retired_at timestamptz,
  created_at timestamptz not null default now()
);
create index shoes_user on public.shoes (user_id);
create unique index shoes_one_default on public.shoes (user_id) where is_default and retired_at is null;
alter table public.shoes enable row level security;
-- No direct table access: everything goes through the functions below.

alter table public.runs add column shoe_id uuid references public.shoes (id) on delete set null;
create index runs_shoe on public.runs (shoe_id) where shoe_id is not null;

-- New runs go on the runner's default pair unless they say otherwise.
create function public.runs_default_shoe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.shoe_id is null then
    new.shoe_id := (select s.id from public.shoes s where s.user_id = new.user_id and s.is_default and s.retired_at is null);
  elsif not exists (select 1 from public.shoes s where s.id = new.shoe_id and s.user_id = new.user_id) then
    new.shoe_id := null; -- never someone else's shoes
  end if;
  return new;
end $$;
revoke execute on function public.runs_default_shoe() from public, anon, authenticated;
create trigger runs_default_shoe before insert on public.runs for each row execute function public.runs_default_shoe();

create function public.my_shoes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  return coalesce((
    select jsonb_agg(x order by (x ->> 'retired')::boolean, x ->> 'added_at' desc)
    from (
      select jsonb_build_object('id', s.id, 'name', s.name, 'is_default', s.is_default, 'start_km', s.start_km, 'reminder_km', s.reminder_km,
                                'retired', s.retired_at is not null, 'added_at', s.created_at,
                                'km', round(s.start_km + coalesce((select sum(r.distance_m) from public.runs r where r.shoe_id = s.id), 0) / 1000.0, 1),
                                'runs', (select count(*) from public.runs r where r.shoe_id = s.id)) as x
      from public.shoes s where s.user_id = v_uid) q), '[]'::jsonb);
end $$;
revoke execute on function public.my_shoes() from public, anon;
grant execute on function public.my_shoes() to authenticated;

-- Add or change a pair. p_id null = add. Making a pair the default moves the default off any other pair.
create function public.save_shoe(p_id uuid, p_name text, p_start_km numeric, p_reminder_km integer, p_default boolean, p_retired boolean default false)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := p_id;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if char_length(v_name) not between 1 and 60 then
    raise exception 'Give the shoes a name (up to 60 characters)' using errcode = '22023';
  end if;
  if public.has_blocked_words(v_name) then
    raise exception 'The name contains words that aren''t allowed on RunLime' using errcode = '22023';
  end if;
  if coalesce(p_default, false) and not coalesce(p_retired, false) then
    update public.shoes set is_default = false where user_id = v_uid and is_default and id is distinct from v_id;
  end if;
  if v_id is null then
    if (select count(*) from public.shoes where user_id = v_uid) >= public.setting_int('shoes.max_per_person', 20) then
      raise exception 'You have reached the most pairs you can keep. Delete one to add another' using errcode = '22023';
    end if;
    insert into public.shoes (user_id, name, start_km, reminder_km, is_default)
    values (v_uid, v_name, coalesce(p_start_km, 0), coalesce(p_reminder_km, public.setting_int('shoes.default_reminder_km', 600)), coalesce(p_default, false))
    returning id into v_id;
  else
    update public.shoes
       set name = v_name, start_km = coalesce(p_start_km, start_km), reminder_km = coalesce(p_reminder_km, reminder_km),
           is_default = coalesce(p_default, false) and not coalesce(p_retired, false),
           retired_at = case when coalesce(p_retired, false) then coalesce(retired_at, now()) end
     where id = v_id and user_id = v_uid;
    if not found then
      raise exception 'Shoes not found' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end $$;
revoke execute on function public.save_shoe(uuid, text, numeric, integer, boolean, boolean) from public, anon;
grant execute on function public.save_shoe(uuid, text, numeric, integer, boolean, boolean) to authenticated;

create function public.delete_shoe(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.shoes where id = p_id and user_id = auth.uid();
  if not found then
    raise exception 'Shoes not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.delete_shoe(uuid) from public, anon;
grant execute on function public.delete_shoe(uuid) to authenticated;

-- Move one of your runs to another pair (or none).
create function public.set_run_shoe(p_run uuid, p_shoe uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if p_shoe is not null and not exists (select 1 from public.shoes where id = p_shoe and user_id = v_uid) then
    raise exception 'Shoes not found' using errcode = 'P0002';
  end if;
  update public.runs set shoe_id = p_shoe where id = p_run and user_id = v_uid;
  if not found then
    raise exception 'Run not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.set_run_shoe(uuid, uuid) from public, anon;
grant execute on function public.set_run_shoe(uuid, uuid) to authenticated;

-- "Download my data" gains the shoes (same export as 20261213000100 plus shoes).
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
                from public.shoes sh where sh.user_id = v_uid)
  );
end;
$$;
