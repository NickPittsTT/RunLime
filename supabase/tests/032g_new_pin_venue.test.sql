-- B13 (message 2026-12-12-03 §2f): "Confirm the new pin" also moves the saved venue, so Venue Search offers the new pin.
begin;
\ir _helpers.psql
select plan(4);

select tests.create_user('admin32g@runlime.test') as admin \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Venue Move 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Venue Move Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.confirm_event_pin(:'race', 'start_line');
select public.confirm_event_pin(:'race', 'checked');
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
select is((select lat from public.venues where lower(name) = 'venue move park'), 10.67::double precision, 'Pin checked saves the venue (as before)');
update public.events set starts_at = now() + interval '30 minutes' where id = :'race';

-- Live race: move the pin about 2 km north, then confirm the new pin.
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(:'race', :'ev'::jsonb || jsonb_build_object('region_id', tests.area_id('Central'), 'starts_at', now() + interval '30 minutes', 'start_lat', 10.6880), '[{"km":5,"label":"5K"}]');
select tests.clear_authentication();
select is((select lat from public.venues where lower(name) = 'venue move park'), 10.67::double precision, 'a waiting pin does not touch the venue');
select tests.authenticate_as(:'admin', 'aal2');
select public.confirm_new_event_pin(:'race', true, true);
select is((select lat from public.search_venues('Venue Move') limit 1), 10.688::double precision, 'Venue Search offers the new position');
select tests.clear_authentication();
select is((select lat::text || ' ' || lng::text from public.venues where lower(name) = 'venue move park'), '10.688 -61.51', 'confirming the new pin updates the venue');

select * from finish();
rollback;
