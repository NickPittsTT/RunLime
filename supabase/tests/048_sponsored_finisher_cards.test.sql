-- Owner message 2026-12-12-04, slice 6.23: sponsored finisher cards, off by default, admin-managed with permission.
begin;
\ir _helpers.psql
select plan(11);

select tests.create_user('admin48@runlime.test') as admin \gset
select tests.create_user('ana48@runlime.test') as ana \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Sponsor 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Sponsor Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset

select is((select (value #>> '{}')::boolean from public.app_settings where key = 'share.sponsored_cards_enabled'), false, 'sponsored cards are off by default');
select ok((select relrowsecurity from pg_class where oid = 'public.finisher_card_sponsors'::regclass), 'RLS on');
select throws_ok(format($$select public.admin_set_finisher_sponsor(%L, 'Lime Juice Co', 'Thanks for running', null, false)$$, :'race'), '22023', null, 'no sponsor without the permission tick');
select lives_ok(format($$select public.admin_set_finisher_sponsor(%L, 'Lime Juice Co', 'Thanks for running', null, true)$$, :'race'), 'admin sets the sponsor slot');
select is(public.finisher_sponsor(:'race', true) ->> 'name', 'Lime Juice Co', 'admin preview works while the switch is off');

select tests.authenticate_as(:'ana');
select is(public.finisher_sponsor(:'race'), null, 'switch off: runners see no sponsor');
select throws_ok(format($$select public.admin_set_finisher_sponsor(%L, 'Me', null, null, true)$$, :'race'), '42501', null, 'runners cannot set sponsors');
select throws_ok($$select * from public.finisher_card_sponsors$$, '42501', null, 'no direct table access');
select is(public.finisher_sponsor(:'race', true), null, 'a runner asking for the admin preview gets nothing');

select tests.clear_authentication();
update public.app_settings set value = 'true'::jsonb where key = 'share.sponsored_cards_enabled';
select tests.authenticate_as(:'ana');
select is(public.finisher_sponsor(:'race') ->> 'line', 'Thanks for running', 'switch on: the card shows the sponsor line');
select tests.clear_authentication();
select is((select count(*)::int from audit.log where table_name = 'finisher_card_sponsors' and row_id = :'race'), 1, 'setting a sponsor is audited');

select * from finish();
rollback;
