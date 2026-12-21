begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('admin58') as admin \gset
select tests.create_user('participant58') as runner \gset
insert into public.user_roles values (:'admin','platform_admin');
update public.app_settings set value='1' where key='clubs.leaderboard_min_members';
\set ev '{"name":"Privacy Test 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin','aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source','runlime','region_id',tests.area_id()),'[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
update public.events set status='published',published_at=now() where id=:'race';
insert into public.rsvps(user_id,event_id,status,adults) values(:'runner',:'race','going',8);
select tests.authenticate_as(:'runner');
select throws_ok(format('select public.event_tools(%L)',:'race'),'42501',null,'Participant cannot see insights');
select tests.authenticate_as(:'admin','aal2');
-- MR7-03 (C-19): the event team sees exact going/maybe/attended counts from one person.
select is(public.event_tools(:'race')->'stats'->'going','8'::jsonb,'One party of eight adults shown exactly');
select tests.clear_authentication();
insert into public.rsvps(user_id,event_id,status)
 select tests.create_user('p58_'||i),:'race','going' from generate_series(1,3) i;
select tests.authenticate_as(:'admin','aal2');
select is(public.event_tools(:'race')->'stats'->'going','11'::jsonb,'Four respondents shown exactly');
select tests.clear_authentication();
insert into public.rsvps(user_id,event_id,status) values(tests.create_user('fifth58'),:'race','going');
select tests.authenticate_as(:'admin','aal2');
select is(public.event_tools(:'race')->'stats','{"going":12,"maybe":0,"attended":0,"results":null}'::jsonb,'Twelve adults exact; counted race entries keep the floor');
select * from finish();
rollback;
