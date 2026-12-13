-- Slice 6.27 (owner message 2026-12-13-05): in-app chat. Privacy settings, message requests, block both ways,
-- non-participants and removed group members, limits, words filter, reports with a limited audited admin view,
-- urgent alerts, admin actions, delete for me / everyone, data download, account deletion, kill switch.
begin;
\ir _helpers.psql
select plan(63);

select tests.create_user('admin50@runlime.test') as admin \gset
select tests.create_user('ana50@runlime.test') as ana \gset
select tests.create_user('ben50@runlime.test') as ben \gset
select tests.create_user('cara50@runlime.test') as cara \gset
select tests.create_user('dan50@runlime.test') as dan \gset
select tests.create_user('eve50@runlime.test') as eve \gset
select tests.create_user('fay50@runlime.test') as fay \gset
select tests.create_user('gil50@runlime.test') as gil \gset
select tests.create_user('hal50@runlime.test') as hal \gset
insert into public.user_roles values (:'admin', 'platform_admin');
-- Ana and Cara follow each other; Dan follows Ana.
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  (:'ana', :'cara', 'accepted', now()), (:'cara', :'ana', 'accepted', now()), (:'dan', :'ana', 'accepted', now());
-- Older accounts (the stricter new-account limit is tested with Hal).
update public.profiles set created_at = now() - interval '30 days' where id <> :'hal';

select ok((select bool_and(relrowsecurity) from pg_class where oid in (
  'public.conversations'::regclass, 'public.conversation_members'::regclass, 'public.messages'::regclass, 'public.message_hidden'::regclass,
  'public.chat_preferences'::regclass, 'public.chat_suspensions'::regclass, 'public.account_suspensions'::regclass,
  'public.chat_report_evidence'::regclass, 'public.chat_report_views'::regclass)), 'RLS on every chat table');

-- ---------------------------------------------------------------- privacy settings and requests
select tests.authenticate_as(:'ana');
select is(public.my_chat_settings() ->> 'who_can_message', 'mutual', 'default: people who follow each other');
select public.start_direct_chat(:'ben') as ana_ben \gset
select public.send_chat_message(:'ana_ben', 'Hi Ben, are you running Sunday?') as m_ab1 \gset
select tests.authenticate_as(:'ben');
select is(jsonb_array_length(public.chat_inbox(false)), 0, 'not following each other: nothing in Ben''s chats');
select is(jsonb_array_length(public.chat_inbox(true)), 1, '... it arrives as a message request');
select is((public.chat_unread_count() ->> 'requests')::int, 1, 'the request is counted');
select tests.clear_authentication();
select is((select count(*)::int from public.notifications where user_id = :'ben' and kind = 'chat_message'), 0, 'no notification for a request');
select tests.authenticate_as(:'ben');
select is(jsonb_array_length(public.chat_messages(:'ana_ben') -> 'messages'), 1, 'Ben can read the request before deciding');
select public.answer_chat_request(:'ana_ben', true);
select is(jsonb_array_length(public.chat_inbox(false)), 1, 'accepted: it moves to Ben''s chats');

select tests.authenticate_as(:'ana');
select public.start_direct_chat(:'cara') as ana_cara \gset
select public.send_chat_message(:'ana_cara', 'Long run tomorrow?') as m_ac1 \gset
select public.send_chat_message(:'ana_cara', 'Meet at 5:30?') as m_ac2 \gset
select tests.clear_authentication();
select is((select status from public.conversation_members where conversation_id = :'ana_cara' and user_id = :'cara'), 'active', 'follow each other: straight into Cara''s chats');
select is((select count(*)::int from public.notifications where user_id = :'cara' and kind = 'chat_message'), 1, 'one notification per chat until it is read (no spam)');

select tests.authenticate_as(:'dan');
select public.set_chat_privacy('following');
select tests.authenticate_as(:'ana');
select public.start_direct_chat(:'dan') as ana_dan \gset
select tests.clear_authentication();
select is((select status from public.conversation_members where conversation_id = :'ana_dan' and user_id = :'dan'), 'active', '"People I follow": Dan follows Ana, so it is a chat');

select tests.authenticate_as(:'eve');
select public.set_chat_privacy('everyone');
select tests.authenticate_as(:'ana');
select public.start_direct_chat(:'eve') as ana_eve \gset
select tests.clear_authentication();
select is((select status from public.conversation_members where conversation_id = :'ana_eve' and user_id = :'eve'), 'active', '"Everyone": no follow needed');

select tests.authenticate_as(:'fay');
select public.set_chat_privacy('nobody');
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.start_direct_chat(%L)$$, :'fay'), '42501', null, '"Nobody": no one can start a chat');

-- Notifications switch respected
select tests.authenticate_as(:'cara');
select public.set_chat_notifications(false);
select ok(public.chat_messages(:'ana_cara') is not null, 'Cara opens the chat');
select tests.clear_authentication();
select is((select count(*)::int from public.notifications where user_id = :'cara' and kind = 'chat_message' and read_at is null), 0, 'opening the chat marks its notification read');
select tests.authenticate_as(:'ana');
select public.send_chat_message(:'ana_cara', 'See you there') as m_ac3 \gset
select tests.clear_authentication();
select is((select count(*)::int from public.notifications where user_id = :'cara' and kind = 'chat_message' and read_at is null), 0, 'chat notifications off: none sent');
-- (Time stands still inside a test transaction, so place the first messages a minute earlier.)
update public.messages set created_at = now() - interval '1 minute' where id in (:'m_ac1', :'m_ac2');
update public.conversation_members set last_delivered_at = now() - interval '30 seconds' where conversation_id = :'ana_cara' and user_id = :'cara';
select tests.authenticate_as(:'ana');
select is(public.chat_messages(:'ana_cara') -> 'messages' -> 0 ->> 'status', 'delivered', 'sent and delivered status (Cara opened the chat)');
select is(public.chat_messages(:'ana_cara') -> 'messages' -> 2 ->> 'status', 'sent', 'a newer message is only sent until Cara opens chat again');

-- ---------------------------------------------------------------- non-participants
select tests.authenticate_as(:'gil');
select is((select count(*)::int from public.messages where conversation_id = :'ana_cara'), 0, 'a non-participant reads no messages (table)');
select throws_ok(format($$select public.chat_messages(%L)$$, :'ana_cara'), 'P0002', null, '... or through the function');
select throws_ok(format($$select public.send_chat_message(%L, 'hello')$$, :'ana_cara'), 'P0002', null, '... and cannot post in it');
select throws_ok($$select * from public.conversations$$, '42501', null, 'no direct access to the conversations table');

-- ---------------------------------------------------------------- block both ways
select tests.authenticate_as(:'ben');
select public.block_user(:'ana');
select is(jsonb_array_length(public.chat_inbox(false)), 0, 'blocking hides the chat from Ben');
select is((select count(*)::int from public.messages where conversation_id = :'ana_ben'), 0, 'and Ana''s messages');
select throws_ok(format($$select public.send_chat_message(%L, 'hi')$$, :'ana_ben'), '42501', null, 'Ben cannot message Ana');
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.send_chat_message(%L, 'hello?')$$, :'ana_ben'), '42501', null, 'Ana cannot message Ben (both directions)');
select throws_ok(format($$select public.start_direct_chat(%L)$$, :'ben'), '42501', null, 'nor start a new chat');

-- ---------------------------------------------------------------- groups
select tests.authenticate_as(:'ana');
select public.create_group_chat('Sunday long run', array[:'cara', :'eve']::uuid[]) as grp \gset
select public.send_chat_message(:'grp', 'Route is the Savannah loop') as m_g1 \gset
select tests.authenticate_as(:'eve');
select is(jsonb_array_length(public.chat_messages(:'grp') -> 'messages'), 1, 'a group member reads the group');
select tests.authenticate_as(:'ana');
select public.remove_group_member(:'grp', :'eve');
select public.send_chat_message(:'grp', 'Eve is out') as m_g2 \gset
select tests.authenticate_as(:'eve');
select throws_ok(format($$select public.chat_messages(%L)$$, :'grp'), 'P0002', null, 'a removed member can no longer read the group');
select is((select count(*)::int from public.messages where conversation_id = :'grp'), 0, '... not even through the table');
select tests.authenticate_as(:'cara');
select throws_ok(format($$select public.remove_group_member(%L, %L)$$, :'grp', :'ana'), '42501', null, 'only the group admin removes people');
select tests.clear_authentication();
update public.app_settings set value = '2' where key = 'chat.group_max_members';
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.add_group_members(%L, array[%L]::uuid[])$$, :'grp', :'dan'), '22023', null, 'group size limit (setting)');

-- ---------------------------------------------------------------- words filter and limits
select tests.clear_authentication();
update public.app_settings set value = '["badword"]' where key = 'moderation.blocked_words';
update public.app_settings set value = '1' where key = 'chat.new_conversations_per_day_new_account';
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.send_chat_message(%L, 'you B4DW0RD')$$, :'ana_cara'), '22023', null, 'blocked words are refused (with the usual disguises)');
select tests.authenticate_as(:'hal');
select public.start_direct_chat(:'eve') as hal_eve \gset
select throws_ok(format($$select public.start_direct_chat(%L)$$, :'cara'), 'P0429', null, 'new accounts (under 7 days) start fewer chats per day');
select tests.clear_authentication();
update public.app_settings set value = '2' where key = 'chat.messages_per_minute';
select tests.authenticate_as(:'hal');
select public.send_chat_message(:'hal_eve', 'one');
select public.send_chat_message(:'hal_eve', 'two');
select throws_ok(format($$select public.send_chat_message(%L, 'three')$$, :'hal_eve'), 'P0429', null, 'messages per minute limit');

-- ---------------------------------------------------------------- delete for me / for everyone
select tests.authenticate_as(:'cara');
select public.delete_chat_message(:'m_ac1', false);
select is(jsonb_array_length(public.chat_messages(:'ana_cara') -> 'messages'), 2, 'delete for me hides it from Cara');
select throws_ok(format($$select public.delete_chat_message(%L, true)$$, :'m_ac2'), '42501', null, 'only the sender can delete for everyone');
select tests.authenticate_as(:'ana');
select is(jsonb_array_length(public.chat_messages(:'ana_cara') -> 'messages'), 3, '... Ana still sees it');
select public.delete_chat_message(:'m_ac3', true);
select is(public.chat_messages(:'ana_cara') -> 'messages' -> 2 ->> 'deleted', 'true', 'deleted for everyone within 15 minutes');
select tests.clear_authentication();
update public.messages set created_at = now() - interval '16 minutes' where id = :'m_ac2';
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.delete_chat_message(%L, true)$$, :'m_ac2'), '22023', null, 'too late to delete for everyone after 15 minutes');

-- ---------------------------------------------------------------- report -> limited admin view -> audit -> actions
select tests.authenticate_as(:'cara');
select public.report_chat('minor_involved', :'m_g2', null, 'Mentions a 15-year-old joining') as rep \gset
select tests.clear_authentication();
select is((select target_kind::text from public.reports where id = :'rep'), 'message', 'the report is about one message');
select ok(public.report_is_urgent('minor_involved') and public.report_is_urgent('chat_sexual_content'), '"May involve a minor" and sexual content are urgent (alert email at once)');
select is((select count(*)::int from public.notifications where user_id = :'admin' and kind = 'report_received' and data ->> 'report_id' = :'rep'), 1, 'admins are notified');
select is((select count(*)::int from public.chat_report_evidence where report_id = :'rep'), 2, 'snapshot: the reported message and the ones before it that Cara could see');
select tests.authenticate_as(:'admin');
select throws_ok(format($$select public.admin_chat_report_context(%L)$$, :'rep'), '42501', null, 'admin view needs MFA');
select tests.authenticate_as(:'admin', 'aal2');
select is(jsonb_array_length(public.admin_chat_report_context(:'rep')), 2, 'the admin sees only the snapshot');
select is((select count(*)::int from public.messages where conversation_id = :'grp'), 0, 'admins cannot read chats directly');
select tests.clear_authentication();
select is((select count(*)::int from audit.log a join public.chat_report_views v on v.id::text = a.row_id
            where a.table_name = 'chat_report_views' and v.report_id = :'rep'), 1, 'every view is audit-logged');
select tests.authenticate_as(:'admin', 'aal2');
select throws_ok(format($$select public.admin_remove_chat_message(%L, %L, 'not in report')$$, :'m_ac1', :'rep'), '42501', null,
                 'only messages in the report''s snapshot can be removed');
select tests.clear_authentication();
select count(*) as rm0 from audit.log where table_name = 'messages' and action = 'update' and reason like 'Removed by an admin%' \gset
select tests.authenticate_as(:'admin', 'aal2');
select public.admin_remove_chat_message(:'m_g2', :'rep', 'Breaks the community rules');
select public.admin_suspend_chat(:'ana', 7, 'Repeated rule breaking in chat');
select tests.clear_authentication();
select is((select count(*)::int from audit.log where table_name = 'messages' and action = 'update' and reason like 'Removed by an admin%'), :rm0 + 1, 'removal is audit-logged with the reason');
select is((select count(*)::int from audit.log where table_name = 'chat_suspensions' and reason = 'Repeated rule breaking in chat'), 1, 'chat suspension is audit-logged');
select tests.authenticate_as(:'cara');
select is(public.chat_messages(:'grp') -> 'messages' -> 1 ->> 'body', null, 'removed message shows no text');
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.send_chat_message(%L, 'hello')$$, :'grp'), '42501', null, 'chat suspension stops sending');
select tests.authenticate_as(:'admin', 'aal2');
select public.admin_suspend_account(:'hal', 'Spam to many runners');
select tests.clear_authentication();
select is((select banned_until from auth.users where id = :'hal'), 'infinity'::timestamptz, 'account suspension blocks sign-in');

-- ---------------------------------------------------------------- data download
select tests.authenticate_as(:'ana');
select ok(jsonb_array_length(public.export_my_data() -> 'chats') >= 4, 'chats are in the data download');
select ok((public.export_my_data() -> 'chats')::text like '%Long run tomorrow?%', 'with the person''s own messages');

-- ---------------------------------------------------------------- account deletion
select tests.clear_authentication();
delete from auth.users where id = :'ana';
select is((select count(*)::int from public.messages where id in (:'m_ac1', :'m_ac2')), 0, '1-to-1 messages are removed with the account');
select is((select sender_id from public.messages where id = :'m_g1'), null, 'group messages stay as "Deleted user"');
select is((select count(*)::int from public.chat_report_evidence where report_id = :'rep'), 2, 'reported messages are kept (retention after the report closes)');
select is((select role from public.conversation_members where conversation_id = :'grp' and user_id = :'cara'), 'admin', 'the group gets a new admin');

-- ---------------------------------------------------------------- kill switch and anon
update public.app_settings set value = 'false' where key = 'chat.enabled';
select tests.authenticate_as(:'cara');
select throws_ok(format($$select public.send_chat_message(%L, 'hi')$$, :'grp'), 'P0001', null, 'chat.enabled off: every chat action refused');
select is((select count(*)::int from public.messages), 0, '... and nothing readable');
select tests.clear_authentication();
set local role anon;
select throws_ok(format($$select public.chat_inbox(false)$$), '42501', null, 'signed-out people cannot use chat');
reset role;

select * from finish();
rollback;
