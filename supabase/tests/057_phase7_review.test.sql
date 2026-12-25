begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('owner57') as runner \gset
select tests.create_user('other57') as other \gset
select tests.create_user('admin57') as admin \gset
insert into public.user_roles values (:'admin','platform_admin');
select ok(not has_function_privilege('authenticated','public.recipient_feature(uuid,text)','execute'),'No cross-user access checks');
select ok(not has_function_privilege('anon','public.open_live(uuid[])','execute'),'Guests cannot open links');
select ok(not has_function_privilege('anon','public.event_tools(uuid)','execute'),'Guests cannot view orders');
select ok(not has_table_privilege('authenticated','public.featured_orders','update'),'No direct editing of orders');
select ok(not has_table_privilege('authenticated','public.live_positions','insert'),'No direct live fixes');
select is((select count(*)::int from cron.job where active and jobname in ('expire-live-positions','smart-registration-deadlines')),2,'Both jobs enabled');
insert into public.follows(follower_id,followee_id,status,accepted_at) values(:'other',:'runner','accepted',now());
select tests.authenticate_as(:'runner');
select public.open_live(array[:'other'::uuid])->>'id' as link \gset
select public.block_user(:'other');
select public.unblock_user(:'other');
select tests.clear_authentication();
insert into public.follows(follower_id,followee_id,status,accepted_at) values(:'other',:'runner','accepted',now());
select is((select count(*)::int from public.live_positions where id=:'link'),0,'Re-follow does not restore a revoked link');
select tests.authenticate_as(:'runner');
select public.open_live(array[:'other'::uuid])->>'id' as second \gset
select tests.clear_authentication();
update public.live_positions set expires_at=now() where id=:'second';
select tests.authenticate_as(:'other');
select is(public.read_live(:'second'),null,'Maximum lifetime independent of fresh fix');
select tests.clear_authentication();
do $$ begin execute (select command from cron.job where jobname='expire-live-positions'); end $$;
select is((select count(*)::int from public.live_positions where id=:'second'),0,'Expiry job deletes the row');

-- A transaction-local subscriber fixture checks scheduler and publisher contexts.
update public.app_settings set value='true' where key='premium.enabled';
update public.app_settings set value='"premium"' where key='premium.features.featured';
select ok(public.has_feature('daily_steps') and public.has_feature('step_goal') and public.has_feature('step_history'),'Steps stay free');
create or replace function public.recipient_active(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=p_user and display_name='owner57')
$$;
insert into public.user_preferences(user_id,region_ids,distance_km)
 select id,array[tests.area_id()],array[5]::numeric[] from public.profiles where id in (:'runner',:'other')
 on conflict(user_id) do update set region_ids=excluded.region_ids,distance_km=excluded.distance_km;
insert into public.notification_settings(user_id,smart_races,smart_deadlines)
 values(:'runner',true,true),(:'other',true,true) on conflict(user_id) do update set smart_races=true,smart_deadlines=true;
\set ev '{"name":"Review Test 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Race Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin','aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source','runlime','region_id',tests.area_id()),'[{"km":5,"label":"5K"}]') as race \gset
select tests.clear_authentication();
update public.events set status='published',published_at=now(),registration_closes_at=now()+interval '2 hours' where id=:'race';
select public.send_deadlines();
select public.send_deadlines();
select is((select count(*)::int from public.notifications where kind='smart_race' and user_id=:'other'),2,'Without Premium: the new-race alert and the reminder too (free for ever, owner 25 Dec 2026)');
select is((select count(*)::int from public.claim_push_batch() where kind='smart_race' and user_id=:'runner'),2,'Eligible recipient gets publication and one deadline');
select tests.authenticate_as(:'admin');
select throws_ok(format('select public.event_tools(%L)',:'race'),'42501',null,'Admin requires MFA');
select tests.authenticate_as(:'admin','aal2');
select public.change_event_tool(:'race','request');
select is(public.event_tools(:'race')->>'price',null,'No business fees from consumer switch');
select throws_ok(format('select public.change_event_tool(%L,''request'')',:'race'),'22023',null,'Reject duplicate');
select throws_ok(format('select public.change_event_tool(%L,''transfer_received'')',:'race'),'42501',null,'No transfer activation');
select public.change_event_tool(:'race','approve');
select public.change_event_tool(:'race','cancel');
select public.change_event_tool(:'race','request');
select is(public.event_tools(:'race')->'order'->>'state','requested','Renewal requires fresh approval');
select tests.authenticate_as(:'runner');
select public.open_live(array[:'other'::uuid])->>'id' as last_link \gset
select tests.clear_authentication();
delete from auth.users where id=:'runner';
select is((select count(*)::int from public.live_positions where id=:'last_link'),0,'Account deletion removes live row');
select * from finish();
rollback;
