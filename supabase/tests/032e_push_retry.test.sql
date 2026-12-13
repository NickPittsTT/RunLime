-- External review T4 (message 2026-12-12-03 §2e): notifications are claimed (not marked sent) before Expo is called,
-- so a failed send is retried after the claim runs out, up to push.max_attempts; only the service role can claim.
begin;
\ir _helpers.psql
select plan(9);

select tests.create_user('ana32e@runlime.test') as ana \gset
insert into public.notifications (user_id, kind, title) values (:'ana', 'new_follower', 'Retry me');
select id as nid from public.notifications where user_id = :'ana' \gset
-- On a database that wasn't reset, older unsent notifications could fill the batch of 10: set them aside (rolled back).
update public.notifications set push_sent_at = now() where id <> :'nid' and push_sent_at is null;

select tests.authenticate_as(:'ana');
select throws_ok($$select * from public.claim_push_batch(10)$$, '42501', null, 'apps cannot claim notifications for sending');
select tests.clear_authentication();

set local role service_role;
select is((select count(*)::int from public.claim_push_batch(10) c where c.id = :'nid'), 1, 'the service role claims an unsent notification');
select is((select count(*)::int from public.claim_push_batch(10) c where c.id = :'nid'), 0, 'a claimed one is not handed out again (no double send)');
reset role;
select is((select push_sent_at from public.notifications where id = :'nid'), null::timestamptz, 'claiming does not mark it sent');
select is((select push_attempts from public.notifications where id = :'nid'), 1, 'one attempt counted');

-- Expo failed (nothing marked); after the claim runs out it is tried again.
update public.notifications set push_claimed_at = now() - interval '6 minutes' where id = :'nid';
set local role service_role;
select is((select count(*)::int from public.claim_push_batch(10) c where c.id = :'nid'), 1, 'after the claim time it is retried');
reset role;

-- Out of attempts: given up.
update public.notifications set push_claimed_at = now() - interval '6 minutes', push_attempts = 5 where id = :'nid';
set local role service_role;
select is((select count(*)::int from public.claim_push_batch(10) c where c.id = :'nid'), 0, 'after push.max_attempts (5) it is not tried again');
reset role;

-- Marked sent: never claimed again.
update public.notifications set push_attempts = 0, push_claimed_at = null, push_sent_at = now() where id = :'nid';
set local role service_role;
select is((select count(*)::int from public.claim_push_batch(10) c where c.id = :'nid'), 0, 'a sent notification is never claimed again');
reset role;
select is((select value #>> '{}' from public.app_settings where key = 'push.max_attempts'), '5', 'attempts limit is a setting');

select * from finish();
rollback;
