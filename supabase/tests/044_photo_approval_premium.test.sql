-- Owner message 2026-12-12-04: slice 6.11 photo approval switch (off by default) and slice 6.24 Premium switch (off).
begin;
\ir _helpers.psql
select plan(18);

select tests.create_user('admin44@runlime.test') as admin \gset
select tests.create_user('ana44@runlime.test') as ana \gset
select tests.create_user('cat44@runlime.test') as cat \gset
insert into public.user_roles values (:'admin', 'platform_admin');
update public.profiles set account_privacy = 'public' where id = :'ana';
select value #>> '{}' as ver from public.app_settings where key = 'photos.disclaimer_version' \gset
-- Posting terms may need accepting first (Phase 6 terms gate).
select tests.authenticate_as(:'ana');
select public.accept_posting_terms();
select tests.clear_authentication();

select is((select value #>> '{}' from public.app_settings where key = 'photos.require_approval'), 'false', 'approval switch: off by default');
select ok((select is_public from public.app_settings where key = 'photos.require_approval'), 'approval switch: a public setting (the app tells uploaders)');

-- Off: a new photo is visible at once (post-moderation)
select tests.authenticate_as(:'ana');
select public.create_photo(null, 'Visible now', :'ver', 800, 600) ->> 'id' as p1 \gset
select tests.authenticate_as(:'cat');
select ok(public.can_view_photo(:'p1'), 'off: others see a new photo at once');

-- On: new photos wait for an admin
select tests.clear_authentication();
update public.app_settings set value = 'true' where key = 'photos.require_approval';
select tests.authenticate_as(:'ana');
select public.create_photo(null, 'Wait for me', :'ver', 800, 600) ->> 'id' as p2 \gset
select ok(public.can_view_photo(:'p2'), 'on: the uploader still sees their own photo');
select is((public.photo_detail(:'p2') ->> 'awaiting_approval')::boolean, true, 'on: the uploader is told it is waiting for approval');
select tests.authenticate_as(:'cat');
select ok(not public.can_view_photo(:'p2'), 'on: others don''t see it before approval');
select throws_ok($$select public.admin_photo_queue()$$, '42501', null, 'queue: admins only');
select throws_ok(format($$select public.admin_approve_photo(%L)$$, :'p2'), '42501', null, 'approve: admins only');
select tests.authenticate_as(:'admin', 'aal2');
select is((select count(*)::int from jsonb_array_elements(public.admin_photo_queue()) x where x ->> 'id' = :'p2'), 1, 'queue: the waiting photo is listed');
select ok(not exists (select 1 from jsonb_array_elements(public.admin_photo_queue()) x where x ->> 'id' = :'p1'), 'queue: photos posted while off are not');
select ok(not (public.admin_photo_queue() -> 0 ? 'user_id') and not (public.admin_photo_queue() -> 0 ? 'email'), 'queue: no names or emails');
select lives_ok(format($$select public.admin_approve_photo(%L)$$, :'p2'), 'approve: admin approves');
select throws_ok(format($$select public.admin_approve_photo(%L)$$, :'p2'), 'P0002', null, 'approve: only waiting photos');
select tests.clear_authentication();
select ok(exists (select 1 from audit.log where table_name = 'photos' and reason = 'Approved (photo approval switch)'), 'approve: audit-logged with a reason');
select tests.authenticate_as(:'cat');
select ok(public.can_view_photo(:'p2'), 'approved: others see it');
select is(public.photo_detail(:'p2') -> 'awaiting_approval', 'null'::jsonb, 'approved: others never see moderation fields');

-- Premium switch (6.24)
select tests.authenticate_as(:'ana');
select is(public.premium_status(), '{"enabled": false, "active": false}'::jsonb, 'premium: off for the pilot; nobody is Premium, nothing is locked');
select tests.authenticate_anon();
select throws_ok($$select public.premium_status()$$, '42501', null, 'premium: signed-in only');
select tests.clear_authentication();

select * from finish();
rollback;
