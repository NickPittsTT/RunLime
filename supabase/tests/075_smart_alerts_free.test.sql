-- Owner, 25 Dec 2026 (PB-1): with Premium switched on, someone who pays nothing still gets new-race alerts and registration
-- deadline reminders, once each; a paid feature stays closed to the same person.
begin;
\ir _helpers.psql
select plan(9);
select tests.create_user('admin75@runlime.test') as admin \gset
select tests.create_user('free75@runlime.test') as free \gset
insert into public.user_roles values (:'admin', 'platform_admin');

-- As an owner who marks everything as paid would leave it (refused for the alerts, once they are on the list).
create function tests.make_paid() returns text language plpgsql as $$
begin update public.app_settings set value = '"premium"' where key = 'premium.features.smart_alerts'; return 'paid';
exception when check_violation then return 'refused'; end $$;
select is(tests.make_paid(), 'refused', 'the alerts cannot be marked as paid');
update public.app_settings set value = 'true' where key = 'premium.enabled';
select is((public.premium_status() ->> 'enabled')::boolean, true, 'Premium is switched on');

select tests.authenticate_as(:'free');
select is((public.premium_status() ->> 'active')::boolean, false, 'this person has no Premium');
select is(public.feature_open('plans'), false, 'a paid feature is closed to them');
select is(public.feature_open('smart_alerts') and public.has_feature('smart_alerts'), true, 'the alerts are open');
select is((select (public.my_entitlements() ->> 'smart_alerts')::boolean), true, 'and the app is told so');
select tests.clear_authentication();

select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, jsonb_build_object('name', 'Free Alerts 5K', 'listing_source', 'runlime', 'region_id', tests.area_id('Central'),
  'starts_at', to_char(now() + interval '20 days', 'YYYY-MM-DD"T"HH24:MI:SSOF'), 'venue_name', 'Alert Park', 'start_lat', 10.67, 'start_lng', -61.51,
  'registration_url', 'https://example.org/r'), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
create function tests.alerts(p_user uuid, p_deadline boolean) returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.notifications where user_id = p_user and kind = 'smart_race' and data ->> 'event_id' is not null and (data ->> 'deadline')::boolean = p_deadline
$$;
select is(tests.alerts(:'free', false), 1, 'a new race: one alert, without paying');
update public.events set registration_closes_at = now() + interval '20 hours' where id = :'race';
select public.smart_matches(:'race', true);
select is(tests.alerts(:'free', true), 1, 'registration closes soon: one reminder, without paying');

update public.app_settings set value = 'false' where key = 'premium.enabled';
select is(public.recipient_feature(:'free', 'smart_alerts') and public.recipient_feature(:'free', 'plans'), true, 'in the pilot everything stays open');
select * from finish();
rollback;
