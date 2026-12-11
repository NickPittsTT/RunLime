-- Owner test A5.2 (message 2026-12-11-01): "Link this run to [race]" on Start (on by default).
begin;
\ir _helpers.psql
select plan(7);

select tests.create_user('admin32@runlime.test') as admin \gset
select tests.create_user('ana32@runlime.test') as ana \gset
select tests.create_user('bob32@runlime.test') as bob \gset
insert into public.user_roles values (:'admin', 'platform_admin');
select gen_random_uuid() as r1 \gset
select gen_random_uuid() as r2 \gset
select gen_random_uuid() as r3 \gset

\set ev '{"name":"Link 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Link Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() + interval '10 minutes' where id = :'race';

select tests.authenticate_as(:'bob');
select is(public.my_race_to_link(), null, 'not checked in: nothing to link');
select tests.authenticate_as(:'ana');
select public.check_in(:'race', 10.6705, -61.5100, 10);
select is(public.my_race_to_link() ->> 'name', 'Link 5K', 'checked in today: Start offers this race');

\set run '{"distance_m":1000,"moving_seconds":300,"elapsed_seconds":300}'
select public.upsert_run(:'run'::jsonb || jsonb_build_object('id', :'r1', 'started_at', now() - interval '5 minutes', 'ended_at', now(), 'link_event_id', :'race'));
select public.upsert_run(:'run'::jsonb || jsonb_build_object('id', :'r2', 'started_at', now() - interval '5 minutes', 'ended_at', now(), 'link_event_id', null));
select public.upsert_run(:'run'::jsonb || jsonb_build_object('id', :'r3', 'started_at', now() - interval '5 minutes', 'ended_at', now()));
select tests.clear_authentication();
select is((select event_id from public.runs where id = :'r1'), :'race'::uuid, 'switch on: linked to the race');
select is((select event_id from public.runs where id = :'r2'), null, 'switch off: not linked');
select is((select event_id from public.runs where id = :'r3'), :'race'::uuid, 'older app (no choice sent): linked automatically, as before');

-- A race id the runner is not checked in to never links.
select tests.authenticate_as(:'bob');
select public.upsert_run(:'run'::jsonb || jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '5 minutes', 'ended_at', now(), 'link_event_id', :'race'));
select tests.clear_authentication();
select is((select count(*)::int from public.runs where user_id = :'bob' and event_id is not null), 0, 'a race the runner did not check in to is never linked');
select tests.authenticate_anon();
select throws_ok($$select public.my_race_to_link()$$, '42501', null, 'signed-out visitors can''t call it');

select * from finish();
rollback;
