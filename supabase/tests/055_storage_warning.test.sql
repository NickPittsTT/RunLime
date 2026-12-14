-- Owner, 14 Dec: warn admins when file storage passes 80% of the free 1 GB or the database 80% of 500 MB;
-- photos and chat images compressed harder.
begin;
\ir _helpers.psql
select plan(10);

select tests.create_user('runner55@runlime.test') as runner \gset
select tests.create_user('admin55@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');

select is((select value #>> '{}' from public.app_settings where key = 'photos.max_px'), '1280', 'race photos: 1280 px');
select is((select value #>> '{}' from public.app_settings where key = 'chat.image_quality'), '0.7', 'chat photos: quality 0.7');

-- 300 MB of files against a 1 GB limit: 29%, no warning.
insert into storage.objects (bucket_id, name, metadata) values ('photos', 'pgtap55/a.jpg', jsonb_build_object('size', 314572800));
select is((public.storage_usage() ->> 'file_warn')::boolean, false, 'below 80%: no warning');
-- Lower the limit to 350 MB: the same files are now over 80%.
update public.app_settings set value = '367001600' where key = 'storage.free_file_bytes';
select is((public.storage_usage() ->> 'file_warn')::boolean, true, 'files past 80% of the limit: warning');
select is((public.storage_usage() -> 'by_bucket' ->> 'photos')::bigint >= 314572800, true, 'sizes per bucket');
update public.app_settings set value = '1' where key = 'storage.free_db_bytes';
select is((public.storage_usage() ->> 'db_warn')::boolean, true, 'database past 80% of the limit: warning');

select tests.authenticate_as(:'runner');
select throws_ok($$select public.admin_storage_usage()$$, '42501', null, 'a runner cannot read storage usage');
select throws_ok($$select public.storage_usage()$$, '42501', null, 'the raw function is service-role only');
select tests.authenticate_as(:'admin', 'aal1');
select throws_ok($$select public.admin_storage_usage()$$, '42501', null, 'admin without MFA refused');
select tests.authenticate_as(:'admin', 'aal2');
select is((public.admin_storage_usage() ->> 'warn_percent')::int, 80, 'an MFA admin reads it');

select * from finish();
rollback;
