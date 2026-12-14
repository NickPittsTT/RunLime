-- Owner message 2026-12-12-04, slice 6.12: race-day home card (my_race_day).
begin;
\ir _helpers.psql
select plan(9);

select tests.create_user('admin46@runlime.test') as admin \gset
select tests.create_user('ana46@runlime.test') as ana \gset
select tests.create_user('bob46@runlime.test') as bob \gset
insert into public.user_roles values (:'admin', 'platform_admin');

\set ev '{"name":"Race Day 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Day Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
-- Ten minutes from now, unless that is already tomorrow in Port of Spain (CI runs near local midnight): then ten
-- minutes ago, which is still today and inside the check-in window.
update public.events set timezone = 'America/Port_of_Spain',
  starts_at = case when ((now() + interval '10 minutes') at time zone 'America/Port_of_Spain')::date = (now() at time zone 'America/Port_of_Spain')::date
                   then now() + interval '10 minutes' else now() - interval '10 minutes' end
 where id = :'race';

set local role anon;
select throws_ok($$select public.my_race_day()$$, '42501', null, 'signed-out visitors cannot call it');
reset role;

select tests.authenticate_as(:'ana');
select is(public.my_race_day(), null, 'not going: no race-day card');
select public.set_rsvp(:'race', 'going', 1, 0);
select is(public.my_race_day() ->> 'name', 'Race Day 5K', 'going to a race today: the card shows it');
select is((public.my_race_day() ->> 'checked_in')::boolean, false, 'step 1 not done yet');

select public.check_in(:'race', 10.6705, -61.5100, 10);
select is((public.my_race_day() ->> 'checked_in')::boolean, true, 'step 1 ticked after GPS check-in');

\set run '{"distance_m":1000,"moving_seconds":300,"elapsed_seconds":300}'
select public.upsert_run(:'run'::jsonb || jsonb_build_object('id', gen_random_uuid(), 'started_at', now() - interval '5 minutes', 'ended_at', now(), 'link_event_id', :'race'));
select isnt(public.my_race_day() ->> 'run_id', null, 'step 2 ticked once a run is linked to the race');
select is((public.my_race_day() ->> 'run_counts')::boolean, true, 'step 3 ready: the run counts, so the finisher card can be shared');

-- Another runner never sees Ana's state; a race on another day shows nothing.
select tests.authenticate_as(:'bob');
select is(public.my_race_day(), null, 'someone not going sees no card');
select tests.clear_authentication();
update public.events set starts_at = now() + interval '3 days' where id = :'race';
select tests.authenticate_as(:'ana');
select is(public.my_race_day(), null, 'a race on another day: no card');

select * from finish();
rollback;
