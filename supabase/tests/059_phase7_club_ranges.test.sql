begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('admin59') as admin \gset
insert into public.user_roles values(:'admin','platform_admin');
create temp table members59 as select n,tests.create_user('member59_'||n) uid from generate_series(1,7) n;
select uid as member from members59 where n=1 \gset
select uid as outsider from members59 where n=7 \gset
insert into public.clubs(name,kind) values('Review team 59','team') returning id as team \gset
insert into public.clubs(name) values('Review club 59') returning id as club \gset
insert into public.club_members(club_id,user_id,status,approved_at)
 select :'team',uid,'approved',now() from members59 where n<=6;
insert into public.club_members(club_id,user_id,status,is_primary,approved_at)
 select :'club',uid,'approved',true,now() from members59 where n<=5;
update public.profiles set leaderboard_opt_in=true where id in (select uid from members59 where n<=4);
update public.app_settings set value='1' where key='clubs.leaderboard_min_members';
\set ev '{"name":"Review 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.67,"start_lng":-61.51,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin','aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source','runlime','region_id',tests.area_id()),'[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
insert into public.rsvps(user_id,event_id,status)
 select uid,:'race','maybe' from members59 where n<=6;
insert into public.runs(id,user_id,started_at,ended_at,distance_m,moving_seconds,elapsed_seconds,splits)
 select gen_random_uuid(),uid,now(),now()+interval '30 minutes',5100,1500,1500,'[300,300,300,300,300]'::jsonb from members59 where n<=6;
select tests.link_runs_to_race(uid,:'race') from members59 where n<=6;
select tests.authenticate_as(:'admin','aal2');
-- MR7-03 (C-19): exact going/maybe/attended for the event team; results keep bands of 5.
select is(public.event_tools(:'race')->'stats','{"going":0,"maybe":6,"attended":6,"results":5}'::jsonb,'Exact event counts; results still banded');
select tests.authenticate_as(:'outsider');
select throws_ok(format('select public.club_snapshot(%L)',:'team'),'42501',null,'Non-member refused');
select tests.authenticate_as(:'member');
select is(public.club_snapshot(:'team'),null,'Four contributors suppressed even with a lower setting');
select tests.clear_authentication();
update public.profiles set leaderboard_opt_in=true where id in (select uid from members59 where n=5);
select tests.authenticate_as(:'member');
select is(public.club_snapshot(:'club'),'{"entry_floor":5,"race_floor":0,"km_floor":25}'::jsonb,'Five contributors in the primary club');
select is(public.club_snapshot(:'team'),public.club_snapshot(:'club'),'Team uses the same bands');
select tests.clear_authentication();
update public.profiles set leaderboard_opt_in=true where id in (select uid from members59 where n=6);
select tests.authenticate_as(:'member');
select is(public.club_snapshot(:'team'),'{"entry_floor":5,"race_floor":0,"km_floor":30}'::jsonb,'Six entries remain in the five band');
select tests.clear_authentication();
update public.app_settings set value='6' where key='clubs.leaderboard_min_members';
select tests.authenticate_as(:'member');
select is(public.club_snapshot(:'club'),null,'Higher configured floor respected');
select tests.clear_authentication();
update public.profiles set leaderboard_opt_in=false where id=:'member';
select tests.authenticate_as(:'member');
select is(public.club_snapshot(:'team'),null,'Opt-out suppresses the remaining group');
select * from finish();
rollback;
