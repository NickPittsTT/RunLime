begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('share56@runlime.test') as runner \gset
select tests.create_user('friend56@runlime.test') as friend \gset
select tests.create_user('visitor56@runlime.test') as other \gset
select tests.create_user('admin56@runlime.test') as admin \gset
insert into public.user_roles values (:'admin','platform_admin');
select ok((select bool_and(relrowsecurity) from pg_class where oid in
 ('public.live_positions'::regclass,'public.featured_orders'::regclass)), 'Both new tables have RLS');
select ok(not has_function_privilege('anon','public.read_live(uuid)','execute'), 'No guest access to links');
select ok(not has_function_privilege('authenticated','public.send_deadlines()','execute'), 'Scheduler only');
select ok((select bool_and(public.feature_open(substring(key from 18))) from public.app_settings
 where key like 'premium.features.%'),'All pilot candidates open');
update public.app_settings set value='true' where key='premium.enabled';
select ok(not public.feature_open('plans'),'Candidate gated only when enabled');
select ok((select bool_and(public.feature_open(id) and public.has_feature(id)) from unnest(array['leaderboards','badges','tracker','safety',
 'live_location','download','lock_screen','basic_alerts','privacy','delete_account','basic_voice']) id),'Protected features always available');
select ok(public.has_feature('tracker'),'Tracker never gated on upload');
update public.app_settings set value='false' where key='premium.enabled';

insert into public.follows(follower_id,followee_id,status,accepted_at) values
 (:'friend',:'runner','accepted',now()),(:'other',:'runner','accepted',now());
select tests.authenticate_as(:'runner');
select throws_ok('select * from public.live_positions','42501',null,'No direct location reads');
select throws_ok('delete from public.live_positions','42501',null,'No direct location writes');
select throws_ok('select * from public.featured_orders','42501',null,'No direct order access');
select throws_ok(format('select public.open_live(array[%L::uuid])',:'admin'),'42501',null,'Non-followers rejected');
select public.open_live(array[:'friend'::uuid])->>'id' as link \gset
select ok(public.live_fix(:'link',10.5,-61.4,now()),'Owner sets current fix');
select ok(not public.live_fix(:'link',10.7,-61.4,now()-interval '1 second'),'No replay');
select tests.authenticate_as(:'other');
select is(public.read_live(:'link'),null,'An unchosen follower with the link cannot read');
select ok(not public.live_fix(:'link',10,-61,now()+interval '1 second'),'No other writer');
select public.close_live(:'link');
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link')->>'lat','10.5','Selected contact can read, stranger could not revoke');
select tests.authenticate_as(:'runner');
select public.close_live(:'link');
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link'),null,'Revocation immediate');
select tests.authenticate_as(:'runner');
select public.open_live(array[:'friend'::uuid])->>'id' as expiring \gset
select tests.clear_authentication();
-- MR7-01 (C-17): a gap no longer ends a link; expiry does. 060 covers gap → stale → resume.
update public.live_positions set expires_at=now() where id=:'expiring';
select tests.authenticate_as(:'friend');
select is(public.read_live(:'expiring'),null,'No read before purge at expiry');
select tests.authenticate_as(:'runner');
select ok(not public.live_fix(:'expiring',10,-61,now()),'Expired links cannot revive');
select throws_ok($$select public.save_profile_style('night','long_run_21k')$$,'42501',null,'Unearned badges forbidden');
select public.save_profile_style('forest',null);
select is(public.profile_style(:'runner')->>'theme','forest','Theme saved');
select tests.authenticate_as(:'admin');
select is(public.profile_style(:'runner'),null,'Private style protected');

select tests.clear_authentication();
insert into public.clubs(name) values('Phase Seven Club') returning id as club \gset
insert into public.club_members(club_id,user_id,status,role,approved_at)
 values (:'club',:'runner','approved','leader',now()),(:'club',:'friend','approved','member',now());
select tests.authenticate_as(:'other');
select throws_ok(format('select public.club_snapshot(%L)',:'club'),'42501',null,'No non-member dashboard');
select tests.authenticate_as(:'friend');
select throws_ok(format('select public.announce_club(%L,''Hello'')',:'club'),'42501',null,'Only a leader can send');
select is(public.club_snapshot(:'club'),null,'Small groups suppressed');
select tests.authenticate_as(:'runner');
select public.announce_club(:'club','A club update');
select throws_ok(format('select public.announce_club(%L,''Again'')',:'club'),'22023',null,'Rate limit');
select tests.authenticate_as(:'friend');
select is((select count(*)::int from public.notifications where kind='club_news'),1,'Approved member inbox');

select tests.clear_authentication();
insert into public.user_preferences(user_id,region_ids,distance_km) values(:'runner',array[tests.area_id()],array[5]::numeric[])
 on conflict(user_id) do update set region_ids=excluded.region_ids,distance_km=excluded.distance_km;
insert into public.notification_settings(user_id,smart_races,smart_deadlines) values(:'runner',true,true)
 on conflict(user_id) do update set smart_races=true,smart_deadlines=true;
\set ev '{"name":"Phase Seven 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin','aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source','runlime','region_id',tests.area_id()),'[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
update public.events set status='published',published_at=now(),registration_closes_at=now()+interval '2 hours' where id=:'race';
select public.send_deadlines();
select public.send_deadlines();
select is((select count(*)::int from public.notifications where user_id=:'runner' and kind='smart_race'),2,'Publication and one deadline');
select is((select count(*)::int from public.notifications where user_id=:'other' and kind='smart_race'),2,'Q27: on by default, without settings or preferences (074 covers the three choices)');
select tests.authenticate_as(:'other');
select throws_ok(format('select public.event_tools(%L)',:'race'),'42501',null,'Event team only');
select throws_ok(format('select public.change_event_tool(%L,''approve'')',:'race'),'42501',null,'No self-approval');
select tests.authenticate_as(:'admin','aal2');
select public.change_event_tool(:'race','request');
select is((public.event_tools(:'race')->'order'->>'amount')::numeric,0::numeric,'Pilot request free');
select public.change_event_tool(:'race','approve');
select ok((select featured_until>now() from public.events where id=:'race'),'Approved placement expires');
select * from finish();
rollback;
