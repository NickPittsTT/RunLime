-- Slice 6.0 (D12): in-app support form.
begin;
\ir _helpers.psql
select plan(13);

select tests.create_user('admin37@runlime.test') as admin \gset
select tests.create_user('ana37@runlime.test') as ana \gset
select tests.create_user('ben37@runlime.test') as ben \gset
insert into public.user_roles values (:'admin', 'platform_admin');

select tests.authenticate_anon();
select throws_ok($$select public.submit_support_request('feedback', 'Great app')$$, '42501', null, 'signed-out people can''t send');

select tests.authenticate_as(:'ana');
select throws_ok($$select public.submit_support_request('spam', 'Great app')$$, '22023', null, 'the topic must be one of the list');
select throws_ok($$select public.submit_support_request('feedback', ' hi ')$$, '22023', null, 'the message needs at least 5 characters');
select public.submit_support_request('problem', 'The map did not load at the start line', '1.0.0', 'android') as req \gset
select is((select count(*)::int from public.my_support_requests()), 1, 'the sender sees their own message');
select throws_ok($$select * from public.support_requests$$, '42501', null, 'no direct table access');
select tests.authenticate_as(:'ben');
select is((select count(*)::int from public.my_support_requests()), 0, 'nobody else sees it');

select tests.clear_authentication();
select ok(exists (select 1 from public.notifications where user_id = :'admin' and kind = 'support_request'), 'admins get an in-app alert');

select tests.authenticate_as(:'admin');
select throws_ok($$select * from public.admin_support_requests()$$, '42501', null, 'admins need MFA (aal2)');
select tests.authenticate_as(:'admin', 'aal2');
select ok(public.admin_support_open_count() >= 1, 'open count for the console');
select is((select message from public.admin_support_requests() where id = :'req'), 'The map did not load at the start line', 'the admin reads it');
select public.admin_close_support_request(:'req', 'Fixed in the next build');
select tests.clear_authentication();
select ok(exists (select 1 from audit.log where table_name = 'support_requests'), 'closing is audit-logged');

-- Daily limit (setting).
update public.app_settings set value = '1' where key = 'support.daily_limit';
select tests.authenticate_as(:'ana');
select throws_ok($$select public.submit_support_request('feedback', 'One more thing to say')$$, '54000', null, 'daily limit');
select is(public.export_my_data() -> 'support_requests' -> 0 ->> 'note', 'Fixed in the next build', 'support messages are in the data export');

select * from finish();
rollback;
