-- Slice 6.27 (owner message 2026-12-13-05): in-app chat for the pilot.
--   1-to-1 and small group chats (creator is the group admin, up to chat.group_max_members), unread counts, sent and
--   delivered status, push through the existing notifications (respecting the user's settings, one per conversation
--   until it is read). Who can message you: everyone / people I follow / people who follow each other (default) /
--   nobody; others arrive as message requests (no notification). Text, emoji and the user's own images (metadata
--   removed by the chat-images Edge Function). Block (both directions), report a message or a conversation, mute,
--   leave a group, delete for me, delete for everyone within chat.delete_for_everyone_minutes.
--   Moderation: admins never read chats routinely. A report snapshots the reported messages and the
--   chat.report_context_messages before them; admins see only that snapshot, and every view is audit-logged.
--   "May involve a minor" and sexual-content reports send the urgent alert email at once.
--   Kill switch chat.enabled; per-user chat suspension; account suspension (sign-in blocked).
--   Not end-to-end encrypted (stated in the Privacy Policy draft and the chat help).

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
insert into public.app_settings (key, value, is_public, description) values
  ('chat.enabled', 'true', true, 'In-app chat on or off for everyone. Off hides chat in the app and refuses every chat action at once.'),
  ('chat.group_max_members', '25', true, 'Most people in one group chat, including the person who created it.'),
  ('chat.messages_per_minute', '20', false, 'Most chat messages one person can send per minute.'),
  ('chat.messages_per_day', '500', false, 'Most chat messages one person can send per day.'),
  ('chat.new_conversations_per_day', '20', false, 'Most new chats (1-to-1 or group) one person can start per day.'),
  ('chat.new_conversations_per_day_new_account', '5', false, 'Most new chats per day for accounts younger than chat.new_account_days.'),
  ('chat.new_account_days', '7', false, 'Accounts younger than this many days have the stricter new-chat limit.'),
  ('chat.group_invites_per_day', '50', false, 'Most people one person can add to group chats per day.'),
  ('chat.delete_for_everyone_minutes', '15', true, 'A sender can delete a message for everyone for this many minutes after sending it.'),
  ('chat.message_max_chars', '2000', true, 'Longest chat message, in characters.'),
  ('chat.report_context_messages', '20', false, 'How many earlier messages an admin sees with a reported message.'),
  ('chat.report_retention_months', '12', false, 'Reported chat messages are kept this many months after the report is closed, then deleted.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Who can message me, notification switch
-- ---------------------------------------------------------------------------
create type public.chat_privacy as enum ('everyone', 'following', 'mutual', 'nobody');

create table public.chat_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  who_can_message public.chat_privacy not null default 'mutual',
  updated_at timestamptz not null default now()
);
create trigger chat_preferences_updated_at before update on public.chat_preferences for each row execute function public.set_updated_at();
alter table public.chat_preferences enable row level security;
revoke all on public.chat_preferences from anon, authenticated;
grant select on public.chat_preferences to authenticated;
create policy "own chat preferences" on public.chat_preferences for select to authenticated using (user_id = (select auth.uid()));

alter table public.notification_settings add column chat_messages boolean not null default true;

-- ---------------------------------------------------------------------------
-- Conversations, members, messages
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  title text check (title is null or char_length(btrim(title)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  -- 1-to-1 only: both ids in order, so a pair has one conversation.
  direct_key text unique check (direct_key is null or char_length(direct_key) = 73),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint group_has_title check (kind = 'direct' or title is not null),
  constraint direct_has_key check (kind = 'group' or direct_key is not null)
);
alter table public.conversations enable row level security;
revoke all on public.conversations from anon, authenticated;

-- status: active (in the chat), request (waiting for the person to accept), declined (request deleted),
-- left (left a group), removed (removed by the group admin).
create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'active' check (status in ('active', 'request', 'declined', 'left', 'removed')),
  muted boolean not null default false,
  hidden_at timestamptz,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  last_delivered_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user on public.conversation_members (user_id, status);
alter table public.conversation_members enable row level security;
revoke all on public.conversation_members from anon, authenticated;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  -- null after the sender deletes their account (group chats show "Deleted user").
  sender_id uuid references public.profiles (id) on delete set null,
  body text check (body is null or char_length(body) <= 4000),
  image_path text unique check (image_path is null or char_length(image_path) <= 200),
  image_width integer check (image_width is null or image_width between 16 and 4096),
  image_height integer check (image_height is null or image_height between 16 and 4096),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  removed_by_admin_at timestamptz
);
create index messages_conversation_created on public.messages (conversation_id, created_at desc);
create index messages_sender on public.messages (sender_id);
alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;

-- "Delete for me".
create table public.message_hidden (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (message_id, user_id)
);
alter table public.message_hidden enable row level security;
revoke all on public.message_hidden from anon, authenticated;

-- Per-user chat suspension and account suspension (admin actions, audit-logged).
create table public.chat_suspensions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  suspended_at timestamptz not null default now(),
  until timestamptz,
  reason text not null check (char_length(btrim(reason)) between 5 and 500)
);
alter table public.chat_suspensions enable row level security;
revoke all on public.chat_suspensions from anon, authenticated;
create trigger chat_suspensions_audit after insert or update or delete on public.chat_suspensions
  for each row execute function audit.capture('user_id', 'suspended_at,until,reason', 'user_id');

create table public.account_suspensions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  suspended_at timestamptz not null default now(),
  reason text not null check (char_length(btrim(reason)) between 5 and 500)
);
alter table public.account_suspensions enable row level security;
revoke all on public.account_suspensions from anon, authenticated;
create trigger account_suspensions_audit after insert or update or delete on public.account_suspensions
  for each row execute function audit.capture('user_id', 'suspended_at,reason', 'user_id');

-- Snapshot taken when a message or conversation is reported: the reported message(s) plus the earlier context.
-- Admins see only this. Kept chat.report_retention_months after the report closes; survives deletion of the
-- messages or the accounts (reported_user_id/sender_id become null).
create table public.chat_report_evidence (
  report_id uuid not null references public.reports (id) on delete cascade,
  message_id uuid not null,
  conversation_id uuid not null,
  sender_id uuid references public.profiles (id) on delete set null,
  sender_name text,
  body text,
  image_path text,
  sent_at timestamptz not null,
  is_reported boolean not null default false,
  primary key (report_id, message_id)
);
alter table public.chat_report_evidence enable row level security;
revoke all on public.chat_report_evidence from anon, authenticated;

alter table public.reports add column chat_user_id uuid references public.profiles (id) on delete set null;

-- Every admin view of a chat report (audit.capture writes the audit-log row with the admin's alias).
create table public.chat_report_views (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  viewed_at timestamptz not null default now()
);
alter table public.chat_report_views enable row level security;
revoke all on public.chat_report_views from anon, authenticated;
create trigger chat_report_views_audit after insert on public.chat_report_views
  for each row execute function audit.capture('id', 'report_id,viewed_at', '');

create trigger messages_admin_audit after update of removed_by_admin_at on public.messages
  for each row when (new.removed_by_admin_at is distinct from old.removed_by_admin_at)
  execute function audit.capture('id', 'conversation_id,removed_by_admin_at', 'sender_id');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function public.chat_enabled() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'chat.enabled'), true)
$$;
revoke execute on function public.chat_enabled() from public, anon, authenticated;

-- Raises unless chat is on, the caller has a profile and (for writing) is not chat-suspended.
create function public.chat_guard(p_write boolean) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not public.chat_enabled() then
    raise exception 'Chat is turned off at the moment' using errcode = 'P0001', hint = 'chat_off';
  end if;
  if p_write and exists (select 1 from public.chat_suspensions s where s.user_id = v_uid and (s.until is null or s.until > now())) then
    raise exception 'You can''t send messages at the moment: your chat is suspended' using errcode = '42501', hint = 'chat_suspended';
  end if;
  return v_uid;
end $$;
revoke execute on function public.chat_guard(boolean) from public, anon, authenticated;

create function public.follows_accepted(p_follower uuid, p_followee uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows f where f.follower_id = p_follower and f.followee_id = p_followee and f.status = 'accepted')
$$;
revoke execute on function public.follows_accepted(uuid, uuid) from public, anon, authenticated;

-- 'allowed', 'request' (outside the recipient's setting) or 'refused' (blocked, Nobody, no profile).
create function public.chat_reach(p_sender uuid, p_recipient uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_pref public.chat_privacy;
begin
  if p_sender = p_recipient or not exists (select 1 from public.profiles where id = p_recipient)
     or public.is_blocked_between(p_sender, p_recipient)
     or exists (select 1 from public.account_suspensions where user_id = p_recipient) then
    return 'refused';
  end if;
  select who_can_message into v_pref from public.chat_preferences where user_id = p_recipient;
  v_pref := coalesce(v_pref, 'mutual');
  return case v_pref
    when 'nobody' then 'refused'
    when 'everyone' then 'allowed'
    when 'following' then case when public.follows_accepted(p_recipient, p_sender) then 'allowed' else 'request' end
    else case when public.follows_accepted(p_recipient, p_sender) and public.follows_accepted(p_sender, p_recipient) then 'allowed' else 'request' end
  end;
end $$;
revoke execute on function public.chat_reach(uuid, uuid) from public, anon, authenticated;

-- Can the caller read this conversation (active or a request waiting for them)?
create function public.chat_can_read(p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members m
                  where m.conversation_id = p_conversation and m.user_id = auth.uid() and m.status in ('active', 'request'))
$$;
revoke execute on function public.chat_can_read(uuid) from public, anon;
grant execute on function public.chat_can_read(uuid) to authenticated;

-- Realtime and direct reads: participants only, never from someone either side has blocked; admins have no policy
-- here (they see reported messages only through admin_chat_report_context).
create function public.chat_message_visible(p_message uuid, p_conversation uuid, p_sender uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.chat_enabled() and public.chat_can_read(p_conversation)
     and (p_sender is null or not public.is_blocked_between(auth.uid(), p_sender))
     and not exists (select 1 from public.message_hidden h where h.message_id = p_message and h.user_id = auth.uid())
$$;
revoke execute on function public.chat_message_visible(uuid, uuid, uuid) from public, anon;
grant execute on function public.chat_message_visible(uuid, uuid, uuid) to authenticated;

grant select on public.messages to authenticated;
create policy "participants read messages" on public.messages for select to authenticated
  using (public.chat_message_visible(id, conversation_id, sender_id));

create function public.chat_check_text(p_body text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) > public.setting_int('chat.message_max_chars', 2000) then
    raise exception 'That message is too long' using errcode = '22023';
  end if;
  if v_body <> '' and public.has_blocked_words(v_body) then
    raise exception 'Your message includes words that aren''t allowed on RunLime. Please change it.' using errcode = '22023', hint = 'blocked_words';
  end if;
  return nullif(v_body, '');
end $$;
revoke execute on function public.chat_check_text(text) from public, anon, authenticated;

create function public.chat_new_conversation_limit(p_uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_new boolean := (select created_at > now() - make_interval(days => public.setting_int('chat.new_account_days', 7)) from public.profiles where id = p_uid);
begin
  perform public.check_rate_limit('chat_new_conversation',
    case when coalesce(v_new, true) then public.setting_int('chat.new_conversations_per_day_new_account', 5)
         else public.setting_int('chat.new_conversations_per_day', 20) end, interval '1 day');
end $$;
revoke execute on function public.chat_new_conversation_limit(uuid) from public, anon, authenticated;

create function public.chat_display_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(btrim(p.nickname), ''), p.display_name) from public.profiles p where p.id = p_user), 'Deleted user')
$$;
revoke execute on function public.chat_display_name(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Settings for the caller
-- ---------------------------------------------------------------------------
create function public.my_chat_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'enabled', public.chat_enabled(),
    'who_can_message', coalesce((select who_can_message from public.chat_preferences where user_id = v_uid), 'mutual'),
    'notifications', coalesce((select chat_messages from public.notification_settings where user_id = v_uid), true),
    'suspended_until', (select coalesce(s.until, 'infinity'::timestamptz) from public.chat_suspensions s
                         where s.user_id = v_uid and (s.until is null or s.until > now())),
    'max_group_members', public.setting_int('chat.group_max_members', 25),
    'delete_for_everyone_minutes', public.setting_int('chat.delete_for_everyone_minutes', 15),
    'max_chars', public.setting_int('chat.message_max_chars', 2000));
end $$;

create function public.set_chat_privacy(p_who public.chat_privacy) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  insert into public.chat_preferences (user_id, who_can_message) values (v_uid, p_who)
  on conflict (user_id) do update set who_can_message = excluded.who_can_message;
end $$;

create function public.set_chat_notifications(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  insert into public.notification_settings (user_id, chat_messages) values (v_uid, coalesce(p_on, true))
  on conflict (user_id) do update set chat_messages = excluded.chat_messages;
end $$;

-- ---------------------------------------------------------------------------
-- Starting chats
-- ---------------------------------------------------------------------------
-- Opens (or finds) the 1-to-1 chat with p_user. Nothing is sent yet; the other person sees it only after a message.
create function public.start_direct_chat(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(true);
  v_key text;
  v_id uuid;
  v_reach text;
begin
  v_reach := public.chat_reach(v_uid, p_user);
  v_key := least(v_uid::text, p_user::text) || ':' || greatest(v_uid::text, p_user::text);
  select id into v_id from public.conversations where direct_key = v_key;
  if v_id is not null then
    -- Coming back to a chat: the caller's own side becomes active again (e.g. after deleting a request).
    if public.is_blocked_between(v_uid, p_user) or exists (select 1 from public.account_suspensions where user_id = p_user)
       or (v_reach = 'refused' and not exists (select 1 from public.conversation_members where conversation_id = v_id and user_id = v_uid and status = 'active')) then
      raise exception 'You can''t message this person' using errcode = '42501', hint = 'chat_refused';
    end if;
    update public.conversation_members
       set status = case when status in ('request', 'declined') then 'active' else status end, hidden_at = null
     where conversation_id = v_id and user_id = v_uid;
    return v_id;
  end if;
  if v_reach = 'refused' then
    raise exception 'You can''t message this person' using errcode = '42501', hint = 'chat_refused';
  end if;
  perform public.chat_new_conversation_limit(v_uid);
  insert into public.conversations (kind, created_by, direct_key) values ('direct', v_uid, v_key) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, status) values
    (v_id, v_uid, 'active'),
    (v_id, p_user, case when v_reach = 'allowed' then 'active' else 'request' end);
  -- The other side stays out of their list until the first message.
  update public.conversation_members set hidden_at = now() where conversation_id = v_id and user_id = p_user;
  return v_id;
end $$;

create function public.chat_add_members(p_conversation uuid, p_adder uuid, p_users uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_reach text;
  v_count integer := 0;
  v_max integer := public.setting_int('chat.group_max_members', 25);
begin
  foreach v_user in array coalesce(p_users, '{}'::uuid[]) loop
    continue when v_user = p_adder;
    continue when exists (select 1 from public.conversation_members where conversation_id = p_conversation and user_id = v_user and status in ('active', 'request'));
    v_reach := public.chat_reach(p_adder, v_user);
    if v_reach = 'refused' then
      raise exception 'One of the people you chose can''t be added' using errcode = '42501', hint = 'chat_refused';
    end if;
    if (select count(*) from public.conversation_members where conversation_id = p_conversation and status in ('active', 'request')) >= v_max then
      raise exception 'A group can have up to % people', v_max using errcode = '22023', hint = 'group_full';
    end if;
    perform public.check_rate_limit('chat_group_invite', public.setting_int('chat.group_invites_per_day', 50), interval '1 day');
    insert into public.conversation_members (conversation_id, user_id, status, joined_at, last_read_at, last_delivered_at)
    values (p_conversation, v_user, case when v_reach = 'allowed' then 'active' else 'request' end, now(), now(), now())
    on conflict (conversation_id, user_id) do update
      set status = excluded.status, role = 'member', hidden_at = null, joined_at = now(), last_read_at = now(), last_delivered_at = now();
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke execute on function public.chat_add_members(uuid, uuid, uuid[]) from public, anon, authenticated;

create function public.create_group_chat(p_title text, p_users uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(true);
  v_title text := btrim(coalesce(p_title, ''));
  v_id uuid;
begin
  if char_length(v_title) not between 1 and 60 then
    raise exception 'Give the group a name (up to 60 characters)' using errcode = '22023';
  end if;
  if public.has_blocked_words(v_title) then
    raise exception 'The group name includes words that aren''t allowed on RunLime' using errcode = '22023', hint = 'blocked_words';
  end if;
  if coalesce(array_length(p_users, 1), 0) < 1 then
    raise exception 'Choose at least one person' using errcode = '22023';
  end if;
  perform public.chat_new_conversation_limit(v_uid);
  insert into public.conversations (kind, title, created_by) values ('group', v_title, v_uid) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, role, status) values (v_id, v_uid, 'admin', 'active');
  perform public.chat_add_members(v_id, v_uid, p_users);
  return v_id;
end $$;

create function public.add_group_members(p_conversation uuid, p_users uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(true);
begin
  if not exists (select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
                  where m.conversation_id = p_conversation and m.user_id = v_uid and m.role = 'admin' and m.status = 'active' and c.kind = 'group') then
    raise exception 'Only the group admin can add people' using errcode = '42501';
  end if;
  return public.chat_add_members(p_conversation, v_uid, p_users);
end $$;

create function public.remove_group_member(p_conversation uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false);
begin
  if not exists (select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
                  where m.conversation_id = p_conversation and m.user_id = v_uid and m.role = 'admin' and m.status = 'active' and c.kind = 'group') then
    raise exception 'Only the group admin can remove people' using errcode = '42501';
  end if;
  if p_user = v_uid then
    raise exception 'Use Leave group to leave' using errcode = '22023';
  end if;
  update public.conversation_members set status = 'removed' where conversation_id = p_conversation and user_id = p_user and status in ('active', 'request');
  if not found then
    raise exception 'That person isn''t in this group' using errcode = 'P0002';
  end if;
end $$;

create function public.leave_group_chat(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false); v_was_admin boolean;
begin
  select role = 'admin' into v_was_admin from public.conversation_members m join public.conversations c on c.id = m.conversation_id
   where m.conversation_id = p_conversation and m.user_id = v_uid and m.status in ('active', 'request') and c.kind = 'group';
  if v_was_admin is null then
    raise exception 'You aren''t in this group' using errcode = 'P0002';
  end if;
  update public.conversation_members set status = 'left', role = 'member' where conversation_id = p_conversation and user_id = v_uid;
  -- The longest-standing active member becomes admin, so a group is never left without one.
  if v_was_admin then
    update public.conversation_members set role = 'admin'
     where (conversation_id, user_id) = (select conversation_id, user_id from public.conversation_members
                                          where conversation_id = p_conversation and status = 'active' order by joined_at limit 1);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Requests, mute, hide
-- ---------------------------------------------------------------------------
create function public.answer_chat_request(p_conversation uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false);
begin
  update public.conversation_members
     set status = case when p_accept then 'active' else 'declined' end,
         hidden_at = case when p_accept then null else now() end,
         last_read_at = now()
   where conversation_id = p_conversation and user_id = v_uid and status = 'request';
  if not found then
    raise exception 'That request was not found' using errcode = 'P0002';
  end if;
end $$;

create function public.set_chat_muted(p_conversation uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false);
begin
  update public.conversation_members set muted = coalesce(p_muted, false)
   where conversation_id = p_conversation and user_id = v_uid and status in ('active', 'request');
  if not found then
    raise exception 'That chat was not found' using errcode = 'P0002';
  end if;
end $$;

-- Removes a chat from the caller's list until a new message arrives (1-to-1), or for good after leaving a group.
create function public.hide_chat(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false);
begin
  update public.conversation_members set hidden_at = now(), last_read_at = now()
   where conversation_id = p_conversation and user_id = v_uid;
  if not found then
    raise exception 'That chat was not found' using errcode = 'P0002';
  end if;
  insert into public.message_hidden (message_id, user_id)
  select id, v_uid from public.messages where conversation_id = p_conversation on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Sending
-- ---------------------------------------------------------------------------
create function public.chat_after_send(p_conversation uuid, p_sender uuid, p_preview text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_conv public.conversations;
  v_reach text;
begin
  select * into v_conv from public.conversations where id = p_conversation;
  update public.conversations set last_message_at = now() where id = p_conversation;
  update public.conversation_members set last_read_at = now(), last_delivered_at = now(), hidden_at = null
   where conversation_id = p_conversation and user_id = p_sender;
  -- 1-to-1: the other side reappears in the list; a deleted request comes back as a request only if the sender
  -- is now within the recipient's setting (otherwise it stays deleted: no spam).
  if v_conv.kind = 'direct' then
    for r in select * from public.conversation_members where conversation_id = p_conversation and user_id <> p_sender loop
      v_reach := public.chat_reach(p_sender, r.user_id);
      if r.status = 'declined' and v_reach = 'allowed' then
        update public.conversation_members set status = 'active', hidden_at = null where conversation_id = p_conversation and user_id = r.user_id;
      elsif r.status in ('active', 'request') then
        update public.conversation_members set hidden_at = null where conversation_id = p_conversation and user_id = r.user_id;
      end if;
    end loop;
  end if;
  -- Push: active, not muted, not blocked, chat notifications on; one unread chat notification per conversation.
  for r in select m.user_id from public.conversation_members m
            where m.conversation_id = p_conversation and m.user_id <> p_sender and m.status = 'active' and not m.muted
              and not public.is_blocked_between(m.user_id, p_sender)
              and coalesce((select s.chat_messages from public.notification_settings s where s.user_id = m.user_id), true)
              and not exists (select 1 from public.notifications n where n.user_id = m.user_id and n.kind = 'chat_message'
                                and n.read_at is null and n.data ->> 'conversation_id' = p_conversation::text) loop
    perform public.notify(r.user_id, 'chat_message',
      case when v_conv.kind = 'group' then 'New message in ' || v_conv.title else 'New message from ' || public.chat_display_name(p_sender) end,
      left(coalesce(p_preview, 'Photo'), 80),
      jsonb_build_object('conversation_id', p_conversation));
  end loop;
end $$;
revoke execute on function public.chat_after_send(uuid, uuid, text) from public, anon, authenticated;

create function public.chat_send_checks(p_conversation uuid, p_uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_conv public.conversations; v_other uuid;
begin
  select * into v_conv from public.conversations where id = p_conversation;
  if v_conv.id is null or not exists (select 1 from public.conversation_members where conversation_id = p_conversation and user_id = p_uid and status = 'active') then
    raise exception 'That chat was not found' using errcode = 'P0002';
  end if;
  if v_conv.kind = 'direct' then
    select user_id into v_other from public.conversation_members where conversation_id = p_conversation and user_id <> p_uid;
    if v_other is null or public.is_blocked_between(p_uid, v_other)
       or exists (select 1 from public.account_suspensions where user_id = v_other)
       or (select who_can_message from public.chat_preferences where user_id = v_other) = 'nobody'
          and (select status from public.conversation_members where conversation_id = p_conversation and user_id = v_other) <> 'active' then
      raise exception 'You can''t message this person' using errcode = '42501', hint = 'chat_refused';
    end if;
  end if;
  perform public.check_rate_limit('chat_message_minute', public.setting_int('chat.messages_per_minute', 20), interval '1 minute');
  perform public.check_rate_limit('chat_message_day', public.setting_int('chat.messages_per_day', 500), interval '1 day');
end $$;
revoke execute on function public.chat_send_checks(uuid, uuid) from public, anon, authenticated;

create function public.send_chat_message(p_conversation uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(true);
  v_body text := public.chat_check_text(p_body);
  v_id uuid;
begin
  if v_body is null then
    raise exception 'Write a message first' using errcode = '22023';
  end if;
  perform public.chat_send_checks(p_conversation, v_uid);
  insert into public.messages (conversation_id, sender_id, body) values (p_conversation, v_uid, v_body) returning id into v_id;
  perform public.chat_after_send(p_conversation, v_uid, v_body);
  return v_id;
end $$;

-- Called by the chat-images Edge Function as the sender, before it stores the (metadata-free) file at the returned path.
create function public.create_chat_image_message(p_conversation uuid, p_caption text, p_width integer, p_height integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(true);
  v_body text := public.chat_check_text(p_caption);
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  perform public.chat_send_checks(p_conversation, v_uid);
  perform public.check_rate_limit('chat_image', public.setting_int('photos.uploads_per_hour', 20), interval '1 hour');
  v_path := p_conversation || '/' || v_id || '.jpg';
  insert into public.messages (id, conversation_id, sender_id, body, image_path, image_width, image_height)
  values (v_id, p_conversation, v_uid, v_body, v_path, p_width, p_height);
  perform public.chat_after_send(p_conversation, v_uid, coalesce(v_body, 'Photo'));
  return jsonb_build_object('id', v_id, 'path', v_path);
end $$;

-- The Edge Function calls this as the sender when storing the file failed.
create function public.discard_chat_image_message(p_message uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.messages where id = p_message and sender_id = auth.uid() and created_at > now() - interval '5 minutes'
$$;

-- Delete for me (any message) or for everyone (own message, within the window). Returns the image path whose file
-- the Edge Function should delete, unless a report snapshot still needs it.
create function public.delete_chat_message(p_message uuid, p_for_everyone boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false); v_m public.messages;
begin
  select * into v_m from public.messages where id = p_message;
  if v_m.id is null or not public.chat_can_read(v_m.conversation_id) then
    raise exception 'That message was not found' using errcode = 'P0002';
  end if;
  if not p_for_everyone then
    insert into public.message_hidden (message_id, user_id) values (p_message, v_uid) on conflict do nothing;
    return null;
  end if;
  if v_m.sender_id is distinct from v_uid then
    raise exception 'You can only delete your own messages for everyone' using errcode = '42501';
  end if;
  if v_m.created_at < now() - make_interval(mins => public.setting_int('chat.delete_for_everyone_minutes', 15)) then
    raise exception 'It''s too late to delete this for everyone. You can still delete it for yourself.' using errcode = '22023', hint = 'too_late';
  end if;
  update public.messages set deleted_at = now(), body = null, image_path = null, image_width = null, image_height = null where id = p_message;
  if v_m.image_path is not null and not exists (select 1 from public.chat_report_evidence e where e.image_path = v_m.image_path) then
    return v_m.image_path;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
create function public.chat_inbox(p_requests boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false);
begin
  -- Opening the list counts as "delivered" for everything up to now.
  update public.conversation_members set last_delivered_at = now()
   where user_id = v_uid and status in ('active', 'request');
  return coalesce((
    select jsonb_agg(row order by (row ->> 'last_message_at') desc) from (
      select jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'muted', m.muted, 'status', m.status, 'role', m.role,
        'title', case when c.kind = 'group' then c.title else public.chat_display_name(o.user_id) end,
        'other_user_id', o.user_id,
        'other_avatar_path', (select p.avatar_path from public.profiles p where p.id = o.user_id),
        'member_count', (select count(*) from public.conversation_members x where x.conversation_id = c.id and x.status in ('active', 'request')),
        'last_message_at', c.last_message_at,
        'last', (select jsonb_build_object('body', case when lm.deleted_at is not null then null when lm.removed_by_admin_at is not null then null else lm.body end,
                                           'image', lm.image_path is not null, 'deleted', lm.deleted_at is not null or lm.removed_by_admin_at is not null,
                                           'mine', lm.sender_id = v_uid, 'sender', public.chat_display_name(lm.sender_id), 'at', lm.created_at)
                   from public.messages lm
                  where lm.conversation_id = c.id and (lm.sender_id is null or not public.is_blocked_between(v_uid, lm.sender_id))
                    and not exists (select 1 from public.message_hidden h where h.message_id = lm.id and h.user_id = v_uid)
                  order by lm.created_at desc limit 1),
        'unread', (select count(*) from public.messages u
                    where u.conversation_id = c.id and u.created_at > m.last_read_at and u.sender_id is distinct from v_uid
                      and u.deleted_at is null and (u.sender_id is null or not public.is_blocked_between(v_uid, u.sender_id)))
      ) as row
        from public.conversation_members m
        join public.conversations c on c.id = m.conversation_id
        left join lateral (select x.user_id from public.conversation_members x
                            where c.kind = 'direct' and x.conversation_id = c.id and x.user_id <> v_uid limit 1) o on true
       where m.user_id = v_uid and m.hidden_at is null
         and m.status = case when p_requests then 'request' else 'active' end
         and (o.user_id is null or not public.is_blocked_between(v_uid, o.user_id))
         -- Groups show from the start; a 1-to-1 chat once it has a message.
         and (c.kind = 'group' or exists (select 1 from public.messages e where e.conversation_id = c.id))
    ) t), '[]'::jsonb);
end $$;

create function public.chat_unread_count() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() or not public.chat_enabled() then
    return jsonb_build_object('chats', 0, 'requests', 0);
  end if;
  return jsonb_build_object(
    'chats', (select count(*) from public.conversation_members m
               where m.user_id = v_uid and m.status = 'active' and m.hidden_at is null
                 and exists (select 1 from public.messages u where u.conversation_id = m.conversation_id and u.created_at > m.last_read_at
                               and u.sender_id is distinct from v_uid and u.deleted_at is null
                               and (u.sender_id is null or not public.is_blocked_between(v_uid, u.sender_id)))),
    'requests', (select count(*) from public.conversation_members m
                  where m.user_id = v_uid and m.status = 'request' and m.hidden_at is null
                    and exists (select 1 from public.messages u where u.conversation_id = m.conversation_id)));
end $$;

create function public.chat_messages(p_conversation uuid, p_before timestamptz default null, p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(false);
  v_me public.conversation_members;
  v_conv public.conversations;
  v_delivered timestamptz;
  v_read timestamptz;
begin
  select * into v_me from public.conversation_members where conversation_id = p_conversation and user_id = v_uid and status in ('active', 'request');
  if v_me.conversation_id is null then
    raise exception 'That chat was not found' using errcode = 'P0002';
  end if;
  select * into v_conv from public.conversations where id = p_conversation;
  -- Opening a chat marks it read (requests too: reading a request doesn't accept it).
  if p_before is null then
    update public.conversation_members set last_read_at = now(), last_delivered_at = now() where conversation_id = p_conversation and user_id = v_uid;
    update public.notifications set read_at = now()
     where user_id = v_uid and kind = 'chat_message' and read_at is null and data ->> 'conversation_id' = p_conversation::text;
  end if;
  -- For the "Delivered" tick: the earliest delivery time among the others who are in the chat.
  select min(last_delivered_at), min(last_read_at) into v_delivered, v_read from public.conversation_members
   where conversation_id = p_conversation and user_id <> v_uid and status = 'active';
  return jsonb_build_object(
    'conversation', jsonb_build_object(
      'id', v_conv.id, 'kind', v_conv.kind, 'status', v_me.status, 'role', v_me.role, 'muted', v_me.muted,
      'title', case when v_conv.kind = 'group' then v_conv.title
                    else (select public.chat_display_name(x.user_id) from public.conversation_members x where x.conversation_id = v_conv.id and x.user_id <> v_uid) end,
      'other_user_id', case when v_conv.kind = 'direct' then (select x.user_id from public.conversation_members x where x.conversation_id = v_conv.id and x.user_id <> v_uid) end,
      'members', case when v_conv.kind = 'group' then
        (select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'name', public.chat_display_name(x.user_id), 'role', x.role, 'status', x.status,
                                                      'blocked', public.is_blocked_between(v_uid, x.user_id)) order by x.joined_at), '[]'::jsonb)
           from public.conversation_members x where x.conversation_id = v_conv.id and x.status in ('active', 'request')) end,
      'can_send', v_me.status = 'active' and not exists (select 1 from public.chat_suspensions s where s.user_id = v_uid and (s.until is null or s.until > now()))),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'sender_id', q.sender_id, 'sender', public.chat_display_name(q.sender_id), 'mine', q.sender_id = v_uid,
               'body', case when q.deleted_at is null and q.removed_by_admin_at is null then q.body end,
               'image_path', case when q.deleted_at is null and q.removed_by_admin_at is null then q.image_path end,
               'image_width', q.image_width, 'image_height', q.image_height,
               'deleted', q.deleted_at is not null, 'removed', q.removed_by_admin_at is not null,
               'at', q.created_at,
               'status', case when q.sender_id is distinct from v_uid then null
                              when v_delivered is not null and v_delivered >= q.created_at then 'delivered' else 'sent' end)
             order by q.created_at)
        from (select * from public.messages mm
               where mm.conversation_id = p_conversation
                 and (p_before is null or mm.created_at < p_before)
                 and mm.created_at >= case when v_conv.kind = 'group' then v_me.joined_at - interval '1 second' else '-infinity'::timestamptz end
                 and (mm.sender_id is null or not public.is_blocked_between(v_uid, mm.sender_id))
                 and not exists (select 1 from public.message_hidden h where h.message_id = mm.id and h.user_id = v_uid)
               order by mm.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 100)) q), '[]'::jsonb));
end $$;

-- People the caller can start a chat with (search by name), with whether it would be a request.
create function public.chat_people(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := public.chat_guard(false); v_q text := btrim(coalesce(p_query, ''));
begin
  if char_length(v_q) < 2 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', p.id, 'name', coalesce(nullif(btrim(p.nickname), ''), p.display_name),
                                        'avatar_path', p.avatar_path, 'reach', public.chat_reach(v_uid, p.id)) order by p.display_name)
      from (select * from public.profiles p
             where p.id <> v_uid and (p.display_name ilike '%' || v_q || '%' or p.nickname ilike '%' || v_q || '%')
               and not public.is_blocked_between(v_uid, p.id)
             limit 20) p
     where public.chat_reach(v_uid, p.id) <> 'refused'), '[]'::jsonb);
end $$;

-- File access for chat images: participants who can read the message.
create function public.can_view_chat_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select public.chat_can_read(m.conversation_id)
                          and m.deleted_at is null and m.removed_by_admin_at is null
                          and (m.sender_id is null or not public.is_blocked_between(auth.uid(), m.sender_id))
                     from public.messages m where m.image_path = p_name), false)
         or (public.is_admin() and exists (select 1 from public.chat_report_evidence e where e.image_path = p_name))
$$;
revoke execute on function public.can_view_chat_file(text) from public, anon;
grant execute on function public.can_view_chat_file(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false;
create policy "chat images: participants read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and public.can_view_chat_file(name));

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
create or replace function public.report_is_urgent(p public.report_category) returns boolean
language sql immutable set search_path = '' as $$
  select p in ('child_safety', 'child_identifiable', 'photo_of_me', 'minor_involved', 'chat_sexual_content')
$$;

create or replace function public.report_category_label(p public.report_category) returns text
language sql immutable
set search_path = ''
as $$
  select case p
    when 'child_safety' then 'A child may be at risk'
    when 'child_identifiable' then 'A child is identifiable in this photo'
    when 'photo_of_me' then 'This is a photo of me'
    when 'sexual_content' then 'Nudity or sexual content'
    when 'harassment' then 'Bullying or harassment'
    when 'hate_or_violence' then 'Hate or violence'
    when 'impersonation' then 'Pretending to be someone else'
    when 'spam' then 'Spam or scam'
    when 'minor_involved' then 'May involve a minor'
    when 'chat_sexual_content' then 'Sexual content in a chat'
    else 'Something else' end
$$;

-- Report a message (p_message) or a whole conversation (p_conversation). Snapshots the evidence at once.
create function public.report_chat(
  p_category public.report_category,
  p_message uuid default null,
  p_conversation uuid default null,
  p_details text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.chat_guard(false);
  v_details text := btrim(coalesce(p_details, ''));
  v_m public.messages;
  v_conv uuid := p_conversation;
  v_until timestamptz;
  v_reported uuid;
  v_id uuid;
  v_n integer := public.setting_int('chat.report_context_messages', 20);
begin
  if p_category not in ('harassment', 'spam', 'chat_sexual_content', 'minor_involved', 'hate_or_violence', 'impersonation', 'other') then
    raise exception 'Choose a reason from the list' using errcode = '22023';
  end if;
  if char_length(v_details) > 1000 then
    raise exception 'Please keep the details under 1,000 characters' using errcode = '22023';
  end if;
  perform public.check_rate_limit('report', public.setting_int('moderation.reports_per_hour', 10), interval '1 hour');
  if p_message is not null then
    select * into v_m from public.messages where id = p_message;
    if v_m.id is null or not public.chat_can_read(v_m.conversation_id) then
      raise exception 'That message was not found' using errcode = 'P0002';
    end if;
    if v_m.sender_id = v_uid then
      raise exception 'You cannot report your own message' using errcode = '22023';
    end if;
    v_conv := v_m.conversation_id;
    v_until := v_m.created_at;
    v_reported := v_m.sender_id;
  else
    if v_conv is null or not public.chat_can_read(v_conv) then
      raise exception 'That chat was not found' using errcode = 'P0002';
    end if;
    v_until := now();
    -- A 1-to-1 report is about the other person; a group report names no one (the admin reads the messages).
    select x.user_id into v_reported from public.conversation_members x join public.conversations c on c.id = x.conversation_id
     where x.conversation_id = v_conv and c.kind = 'direct' and x.user_id <> v_uid;
  end if;
  insert into public.reports (reporter_id, category, target_kind, target_ref, details, chat_user_id)
  values (v_uid, p_category, case when p_message is not null then 'message' else 'conversation' end::public.report_target,
          coalesce(p_message, v_conv)::text, v_details, v_reported)
  returning id into v_id;
  -- Evidence: the reported message (or the latest message, for a conversation) and the v_n before it that the
  -- reporter could see. Nothing else from the chat is ever shown to admins.
  insert into public.chat_report_evidence (report_id, message_id, conversation_id, sender_id, sender_name, body, image_path, sent_at, is_reported)
  select v_id, q.id, q.conversation_id, q.sender_id, public.chat_display_name(q.sender_id),
         case when q.deleted_at is null then q.body end, case when q.deleted_at is null then q.image_path end, q.created_at,
         case when p_message is not null then q.id = p_message else q.sender_id is distinct from v_uid end
    from (select mm.* from public.messages mm
           where mm.conversation_id = v_conv and mm.created_at <= v_until
             and not exists (select 1 from public.message_hidden h where h.message_id = mm.id and h.user_id = v_uid)
           order by mm.created_at desc limit v_n + 1) q;
  return v_id;
end $$;

-- Admin in-app notice wording: chat reports point to /admin/chat-reports (photos keep their wording).
create or replace function public.notify_admins_of_report() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare r record; v_site text := (select value #>> '{}' from public.app_settings where key = 'legal.website');
        v_chat boolean := new.target_kind in ('message', 'conversation');
begin
  for r in select distinct user_id from public.user_roles where role in ('super_admin', 'platform_admin') loop
    perform public.notify(r.user_id, 'report_received',
      case when new.category in ('child_safety', 'minor_involved') then 'Urgent report: ' || lower(public.report_category_label(new.category))
           when public.report_is_urgent(new.category) then 'Urgent report: ' || public.report_category_label(new.category)
           else 'New report: ' || public.report_category_label(new.category) end,
      case when new.category in ('child_safety', 'minor_involved') then 'Review it in the admin console now. Child-safety reports come first.'
           when v_chat and public.report_is_urgent(new.category) then 'Review the reported chat messages in the admin console now.'
           when public.report_is_urgent(new.category) then 'The photo is hidden until you review it. Review it in the admin console now.'
           else 'Review it in the admin console within 48 hours.' end,
      jsonb_build_object('report_id', new.id, 'url', case when v_site is not null then rtrim(v_site, '/') || case when v_chat then '/admin/chat-reports' else '/admin/reports' end end));
  end loop;
  return null;
end;
$$;

-- Admin: chat reports (newest urgent first). Names only, no messages.
create function public.admin_chat_reports(p_status public.report_status default 'open') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'category', r.category, 'label', public.report_category_label(r.category), 'urgent', public.report_is_urgent(r.category),
      'about', r.target_kind, 'details', r.details, 'status', r.status, 'created_at', r.created_at,
      'resolved_at', r.resolved_at, 'resolution_note', r.resolution_note,
      'reported_user_id', r.chat_user_id, 'reported_name', case when r.chat_user_id is not null then public.chat_display_name(r.chat_user_id) end,
      'chat_suspended', exists (select 1 from public.chat_suspensions s where s.user_id = r.chat_user_id and (s.until is null or s.until > now())),
      'account_suspended', exists (select 1 from public.account_suspensions s where s.user_id = r.chat_user_id))
    order by public.report_is_urgent(r.category) desc, r.created_at)
    from public.reports r where r.target_kind in ('message', 'conversation') and r.status = p_status), '[]'::jsonb);
end $$;

-- Admin: the snapshot for one report. Every call is audit-logged (chat_report_views → audit.log).
create function public.admin_chat_report_context(p_report uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.reports where id = p_report and target_kind in ('message', 'conversation')) then
    raise exception 'That report was not found' using errcode = 'P0002';
  end if;
  insert into public.chat_report_views (report_id) values (p_report);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'message_id', e.message_id, 'sender_id', e.sender_id, 'sender', e.sender_name, 'body', e.body, 'image_path', e.image_path,
      'at', e.sent_at, 'reported', e.is_reported,
      'removed', exists (select 1 from public.messages m where m.id = e.message_id and m.removed_by_admin_at is not null))
    order by e.sent_at) from public.chat_report_evidence e where e.report_id = p_report), '[]'::jsonb);
end $$;

create function public.admin_chat_warn(p_report uuid, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_text text := btrim(coalesce(p_message, ''));
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(v_text) not between 10 and 500 then
    raise exception 'Write the warning (10 to 500 characters)' using errcode = '22023';
  end if;
  select chat_user_id into v_user from public.reports where id = p_report;
  if v_user is null then
    raise exception 'No one to warn on this report' using errcode = 'P0002';
  end if;
  perform set_config('runlime.audit_reason', 'Chat warning sent', true);
  perform public.notify(v_user, 'moderation_warning', 'A message from RunLime moderators', v_text, jsonb_build_object('report_id', p_report));
  update public.reports set resolution_note = left(coalesce(resolution_note || ' · ', '') || 'Warning sent', 500) where id = p_report;
end $$;

create function public.admin_remove_chat_message(p_message uuid, p_report uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  -- Only messages that are part of a report's snapshot can be acted on (admins never browse chats).
  if not exists (select 1 from public.chat_report_evidence e where e.report_id = p_report and e.message_id = p_message) then
    raise exception 'That message is not part of this report' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'Removed by an admin: ' || left(btrim(coalesce(p_note, '')), 200), true);
  update public.messages set removed_by_admin_at = now() where id = p_message and removed_by_admin_at is null;
end $$;

create function public.admin_suspend_chat(p_user uuid, p_days integer, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Give a reason (at least 5 characters)' using errcode = '22023';
  end if;
  perform set_config('runlime.audit_reason', btrim(p_reason), true);
  insert into public.chat_suspensions (user_id, until, reason)
  values (p_user, case when coalesce(p_days, 0) > 0 then now() + make_interval(days => p_days) end, btrim(p_reason))
  on conflict (user_id) do update set suspended_at = now(), until = excluded.until, reason = excluded.reason;
end $$;

create function public.admin_unsuspend_chat(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', btrim(coalesce(p_reason, '')), true);
  delete from public.chat_suspensions where user_id = p_user;
end $$;

-- Account suspension: sign-in is blocked (auth ban) and every session is signed out; the person keeps their data
-- and can ask support for a copy. Admin accounts can't be suspended here.
create function public.admin_suspend_account(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Give a reason (at least 5 characters)' using errcode = '22023';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_user and role in ('super_admin', 'platform_admin')) then
    raise exception 'Admin accounts can''t be suspended here' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', btrim(p_reason), true);
  insert into public.account_suspensions (user_id, reason) values (p_user, btrim(p_reason))
  on conflict (user_id) do update set suspended_at = now(), reason = excluded.reason;
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
end $$;

create function public.admin_unsuspend_account(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', btrim(coalesce(p_reason, '')), true);
  delete from public.account_suspensions where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
end $$;

-- Reported messages are kept chat.report_retention_months after the report closes, then deleted.
create function public.purge_chat_report_evidence() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  delete from public.chat_report_evidence e using public.reports r
   where r.id = e.report_id and r.status <> 'open'
     and r.resolved_at < now() - make_interval(months => public.setting_int('chat.report_retention_months', 12));
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke execute on function public.purge_chat_report_evidence() from public, anon, authenticated;
select cron.schedule('purge-chat-report-evidence', '23 4 * * *', $$select public.purge_chat_report_evidence()$$);

-- ---------------------------------------------------------------------------
-- Account deletion: the person's 1-to-1 messages are removed; group messages stay as "Deleted user" (sender_id
-- becomes null through the foreign key). Report snapshots are kept until their retention ends.
-- ---------------------------------------------------------------------------
create function public.chat_on_profile_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.messages m using public.conversations c
   where c.id = m.conversation_id and c.kind = 'direct' and m.sender_id = old.id;
  -- Groups they admin get a new admin.
  update public.conversation_members x set role = 'admin'
   where (x.conversation_id, x.user_id) in (
     select distinct on (a.conversation_id) a.conversation_id, a.user_id
       from public.conversation_members a
      where a.status = 'active' and a.user_id <> old.id
        and a.conversation_id in (select conversation_id from public.conversation_members where user_id = old.id and role = 'admin')
      order by a.conversation_id, a.joined_at);
  return old;
end $$;
revoke execute on function public.chat_on_profile_delete() from public, anon, authenticated;
create trigger profiles_chat_delete before delete on public.profiles for each row execute function public.chat_on_profile_delete();

-- Image files of a user (the chat-images function deletes them before account deletion), except evidence.
create function public.my_chat_image_files() returns table (path text)
language sql stable security definer set search_path = '' as $$
  select m.image_path from public.messages m
   where m.sender_id = auth.uid() and m.image_path is not null
     and not exists (select 1 from public.chat_report_evidence e where e.image_path = m.image_path)
$$;
revoke execute on function public.my_chat_image_files() from public, anon;
grant execute on function public.my_chat_image_files() to authenticated;

-- ---------------------------------------------------------------------------
-- Data download: chats the person is in, with their own messages (other people's messages are theirs).
-- ---------------------------------------------------------------------------
alter function public.export_my_data() rename to export_my_data_before_chat;
revoke execute on function public.export_my_data_before_chat() from public, anon, authenticated;

create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  return public.export_my_data_before_chat() || jsonb_build_object(
    'chat_settings', jsonb_build_object(
      'who_can_message', coalesce((select who_can_message from public.chat_preferences where user_id = v_uid), 'mutual'),
      'notifications', coalesce((select chat_messages from public.notification_settings where user_id = v_uid), true)),
    'chats', (select coalesce(jsonb_agg(jsonb_build_object(
                'conversation_id', c.id, 'kind', c.kind, 'group_name', c.title, 'your_status', m.status, 'your_role', m.role,
                'muted', m.muted, 'joined_at', m.joined_at,
                'people', (select coalesce(jsonb_agg(public.chat_display_name(x.user_id)), '[]'::jsonb) from public.conversation_members x
                            where x.conversation_id = c.id and x.user_id <> v_uid and x.status in ('active', 'request')),
                'your_messages', (select coalesce(jsonb_agg(jsonb_build_object('sent_at', mm.created_at, 'text', mm.body, 'image_file', mm.image_path,
                                                                               'deleted_for_everyone_at', mm.deleted_at, 'removed_by_admin_at', mm.removed_by_admin_at)
                                                            order by mm.created_at), '[]'::jsonb)
                                    from public.messages mm where mm.conversation_id = c.id and mm.sender_id = v_uid))
              order by c.created_at), '[]'::jsonb)
                from public.conversation_members m join public.conversations c on c.id = m.conversation_id where m.user_id = v_uid),
    'chat_suspension', (select jsonb_build_object('since', s.suspended_at, 'until', s.until, 'reason', s.reason)
                          from public.chat_suspensions s where s.user_id = v_uid));
end $$;

-- ---------------------------------------------------------------------------
-- Grants (callable by signed-in people; each function checks the caller itself)
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.my_chat_settings()', 'public.set_chat_privacy(public.chat_privacy)', 'public.set_chat_notifications(boolean)',
    'public.start_direct_chat(uuid)', 'public.create_group_chat(text, uuid[])', 'public.add_group_members(uuid, uuid[])',
    'public.remove_group_member(uuid, uuid)', 'public.leave_group_chat(uuid)', 'public.answer_chat_request(uuid, boolean)',
    'public.set_chat_muted(uuid, boolean)', 'public.hide_chat(uuid)', 'public.send_chat_message(uuid, text)',
    'public.create_chat_image_message(uuid, text, integer, integer)', 'public.discard_chat_image_message(uuid)',
    'public.delete_chat_message(uuid, boolean)', 'public.chat_inbox(boolean)', 'public.chat_unread_count()',
    'public.chat_messages(uuid, timestamptz, integer)', 'public.chat_people(text)',
    'public.report_chat(public.report_category, uuid, uuid, text)',
    'public.admin_chat_reports(public.report_status)', 'public.admin_chat_report_context(uuid)', 'public.admin_chat_warn(uuid, text)',
    'public.admin_remove_chat_message(uuid, uuid, text)', 'public.admin_suspend_chat(uuid, integer, text)',
    'public.admin_unsuspend_chat(uuid, text)', 'public.admin_suspend_account(uuid, text)', 'public.admin_unsuspend_account(uuid, text)',
    'public.export_my_data()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Realtime (new messages in an open chat); RLS above decides who receives them.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
