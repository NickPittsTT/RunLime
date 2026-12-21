-- Phase 7 MR7-03 (C-18): organisers see exact going, maybe and attended counts
-- for their own event from one person; others are refused; club dashboards keep the floor.
begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('admin61') as admin \gset
select tests.create_user('runner61') as runner \gset
select tests.create_user('maybe61') as maybe \gset
insert into public.user_roles values (:'admin','platform_admin');
\set ev '{"name":"Exact Count 5K","starts_at":"2031-06-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.67,"start_lng":-61.51,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin','aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source','runlime','region_id',tests.area_id()),'[{"km":5,"label":"5K"}]') as race \gset
select is(public.event_tools(:'race')->'stats','{"going":0,"maybe":0,"attended":0,"results":null}'::jsonb,'No replies yet shows zeros, not withheld');
select tests.clear_authentication();
update public.events set status='published',published_at=now() where id=:'race';
insert into public.rsvps(user_id,event_id,status) values(:'runner',:'race','going');
select tests.authenticate_as(:'admin','aal2');
select is(public.event_tools(:'race')->'stats'->'going','1'::jsonb,'One person going is shown as 1');
select tests.clear_authentication();
insert into public.rsvps(user_id,event_id,status,adults) values(:'maybe',:'race','maybe',2);
insert into public.check_ins(user_id,event_id,status) values(:'runner',:'race','gps');
select tests.authenticate_as(:'admin','aal2');
select is(public.event_tools(:'race')->'stats','{"going":1,"maybe":2,"attended":1,"results":null}'::jsonb,'Exact maybe and attended from one person; results keep the floor');
select tests.authenticate_as(:'runner');
select throws_ok(format('select public.event_tools(%L)',:'race'),'42501',null,'A participant cannot see the counts');
select tests.clear_authentication();
select throws_ok(format('select public.event_tools(%L)',:'race'),'42501',null,'Signed out refused');
select ok(not has_function_privilege('anon','public.event_tools(uuid)','execute'),'Guests have no execute right');
-- Club dashboards keep the floor of five (unchanged by MR7-03).
select ok(pg_get_functiondef('public.club_snapshot(uuid)'::regprocedure) like '%greatest(5,%','Club and team dashboards keep the minimum of 5');
select * from finish();
rollback;
