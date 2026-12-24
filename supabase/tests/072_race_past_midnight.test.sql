-- Independent review 2026-12-24-01, finding 1: a race's emergency details past midnight.
begin;
\ir _helpers.psql
select plan(40);

-- The deployed functions with a clock the test can set: their own text, with now() replaced.
create or replace function tests.now() returns timestamptz language sql stable as $$ select current_setting('tests.now')::timestamptz $$;
grant usage on schema tests to authenticated;
select set_config('tests.now', now()::text, true);
do $do$
declare f text;
begin
  foreach f in array array['public.my_race_day()', 'public.event_emergency_today(uuid)'] loop
    execute replace(pg_get_functiondef(f::regprocedure), 'now()', 'tests.now()');
  end loop;
end $do$;
create function tests.at(p text) returns text language sql as $$ select set_config('tests.now', (p::timestamp at time zone 'America/Port_of_Spain')::text, true) $$;
-- What the app does (emergency.ts): the chosen race, else the run's race, else the daily choice; the answer must be of that race.
create function tests.shown(p_chosen uuid default null, p_linked uuid default null) returns text language sql stable as $$
  select r ->> 'name' from (select coalesce(p_chosen, p_linked, (public.my_race_day() ->> 'event_id')::uuid) as id) c,
    lateral (select public.event_emergency_today(c.id) as r) x where (r ->> 'event_id')::uuid = c.id
$$;

select tests.create_user('ana72@runlime.test') as ana \gset
select tests.create_user('bob72@runlime.test') as bob \gset
insert into public.events (listing_source, slug, name, starts_at, timezone, region_id, venue_name, start_lat, start_lng, registration_url, status, published_at)
values ('runlime', 'night-72', 'Night A', '2031-12-23T23:00:00-04:00', 'America/Port_of_Spain', tests.area_id('Central'), 'Park', 10.67, -61.51, 'https://example.org/r', 'published', now()) returning id as a \gset
insert into public.events (listing_source, slug, name, starts_at, timezone, region_id, venue_name, start_lat, start_lng, registration_url, status, published_at)
values ('runlime', 'morning-72', 'Morning B', '2031-12-24T17:00:00-04:00', 'America/Port_of_Spain', tests.area_id('Central'), 'Park', 10.67, -61.51, 'https://example.org/r', 'published', now()) returning id as b \gset
insert into public.event_emergency (event_id, medical_tent, contact_name, contact_phone) values (:'a', 'Tent A', 'Doctor A', '868 555-0100'), (:'b', 'Tent B', 'Doctor B', '868 555-0101');
select tests.authenticate_as(:'ana');
select tests.clear_authentication();
insert into public.rsvps (event_id, user_id, status) values (:'a', :'ana', 'going');

-- One race.
select tests.authenticate_as(:'ana');
select tests.at('2031-12-22 23:59:59') \g /dev/null
select is(tests.shown(), null, 'the day before: nothing');
select tests.at('2031-12-23 00:00') \g /dev/null
select is(tests.shown(), 'Night A', 'from the start of its own day');
select tests.at('2031-12-23 23:59:59.999999') \g /dev/null
select is(tests.shown(), 'Night A', 'just before midnight');
select tests.at('2031-12-24 00:00') \g /dev/null
select is(tests.shown(), 'Night A', 'at midnight it stays');
select tests.at('2031-12-24 03:00') \g /dev/null
select is(tests.shown(), 'Night A', 'and through the night');
select tests.at('2031-12-24 10:59:59.999999') \g /dev/null
select is(tests.shown(), 'Night A', 'just before 12 hours after the start');
select is((public.event_emergency_today(:'a') ->> 'until')::timestamptz, '2031-12-24T11:00:00-04:00'::timestamptz, 'the phone is told the same end');
select tests.at('2031-12-24 11:00') \g /dev/null
select is(tests.shown(), null, 'at 12 hours it is over, as on the phone');
select tests.at('2031-12-24 11:00:01') \g /dev/null
select is(tests.shown(), null, 'and after');

-- A second race the next day.
select tests.clear_authentication();
insert into public.rsvps (event_id, user_id, status) values (:'b', :'ana', 'going');
select tests.authenticate_as(:'ana');
select tests.at('2031-12-23 23:59:59') \g /dev/null
select is(tests.shown(), 'Night A', 'two races: before midnight the first');
select tests.at('2031-12-24 00:00') \g /dev/null
select is(tests.shown(), 'Night A', 'at midnight the next day''s race does not take its place');
select tests.at('2031-12-24 10:59:59') \g /dev/null
select is(tests.shown(), 'Night A', 'nor until its 12 hours are over');
select tests.at('2031-12-24 11:00') \g /dev/null
select is(tests.shown(), 'Morning B', 'then the next race comes');
-- The order stays: chosen race, the run's race, the daily choice.
select tests.at('2031-12-24 03:00') \g /dev/null
select is(tests.shown(:'b', :'a'), 'Morning B', 'a chosen race comes first');
select is(tests.shown(null, :'b'), 'Morning B', 'then the race of the run');
select is(tests.shown(null, :'a'), 'Night A', 'whichever that is');
select is(tests.shown(), 'Night A', 'then the daily choice');

-- Who, and which races.
select tests.authenticate_as(:'bob');
select is(tests.shown(), null, 'someone not going gets nothing');
select tests.clear_authentication();
insert into public.rsvps (event_id, user_id, status) values (:'a', :'bob', 'maybe');
select tests.authenticate_as(:'bob');
select is(tests.shown(), null, 'nor someone who may come');
select tests.clear_authentication();
update public.events set status = 'cancelled' where id = :'a';
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Morning B', 'a cancelled race holds nothing back');
select tests.clear_authentication();
update public.events set status = 'published', starts_at = '2031-12-23T06:00:00-04:00' where id = :'a';
select tests.authenticate_as(:'ana');
select tests.at('2031-12-23 23:59:59') \g /dev/null
select is(tests.shown(), 'Night A', 'a morning race stays for its whole day, as before');
select tests.at('2031-12-24 00:00') \g /dev/null
select is(tests.shown(), 'Morning B', 'and ends with it');
-- The race's own time zone counts, not the server's or the phone's.
select tests.clear_authentication();
update public.events set starts_at = '2031-12-24T03:00:00+00', timezone = 'UTC' where id = :'a';
select tests.authenticate_as(:'ana');
select tests.at('2031-12-23 19:59:59') \g /dev/null
select is(tests.shown(), null, 'another time zone: not before its own day');
select tests.at('2031-12-23 20:00') \g /dev/null
select is(tests.shown(), 'Night A', 'from its own midnight');
select tests.at('2031-12-24 19:59:59') \g /dev/null
select is(tests.shown(), 'Night A', 'to its own next midnight');
select tests.at('2031-12-24 20:00') \g /dev/null
select is(tests.shown(), 'Morning B', 'and no longer');

-- MN-1 (Main Reviewer) and the owner's answer, 24 Dec 2026: the race the runner has checked in to comes first, the latest start
-- first. Check-in needs GPS at the start area, so it is the best evidence of where the runner is.
select tests.clear_authentication();
update public.events set starts_at = '2031-12-23T23:00:00-04:00', timezone = 'America/Port_of_Spain' where id = :'a';
update public.events set starts_at = '2031-12-24T06:00:00-04:00' where id = :'b';
select tests.authenticate_as(:'ana');
select tests.at('2031-12-24 06:30') \g /dev/null
select is(tests.shown(), 'Night A', 'checked in nowhere: the first race until its 12 hours are over');
select tests.clear_authentication();
insert into public.check_ins (event_id, user_id) values (:'b', :'bob');
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Night A', 'somebody else''s check-in changes nothing');
select tests.clear_authentication();
insert into public.check_ins (event_id, user_id) values (:'b', :'ana');
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Morning B', 'checked in at the next race only: that race, at 06:30');
select is(public.my_race_day() ->> 'checked_in', 'true', 'and the card on Home is of the same race');
select tests.at('2031-12-24 05:30') \g /dev/null
select is(tests.shown(), 'Morning B', 'also before its start');
select tests.at('2031-12-24 10:59:59') \g /dev/null
select is(tests.shown(), 'Morning B', 'and after the finish');
select is(tests.shown(null, :'a'), 'Night A', 'the race of the run still comes before it');
select is(tests.shown(:'a', :'b'), 'Night A', 'and a chosen race before both');
select tests.clear_authentication();
insert into public.check_ins (event_id, user_id) values (:'a', :'ana');
select tests.authenticate_as(:'ana');
select tests.at('2031-12-24 06:30') \g /dev/null
select is(tests.shown(), 'Morning B', 'checked in at both: the latest start');
select tests.clear_authentication();
delete from public.check_ins where event_id = :'b' and user_id = :'ana';
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Night A', 'checked in at the first only: it stays');
select tests.at('2031-12-24 11:00') \g /dev/null
select is(tests.shown(), 'Morning B', 'and a check-in does not keep it past its 12 hours');
-- Two races on one day.
select tests.clear_authentication();
delete from public.check_ins where user_id = :'ana';
update public.events set starts_at = '2031-12-24T05:00:00-04:00' where id = :'a';
update public.events set starts_at = '2031-12-24T18:00:00-04:00' where id = :'b';
select tests.authenticate_as(:'ana');
select tests.at('2031-12-24 17:30') \g /dev/null
select is(tests.shown(), 'Night A', 'two races on one day: the first, as before');
select tests.clear_authentication();
insert into public.check_ins (event_id, user_id) values (:'a', :'ana');
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Night A', 'checked in at the first: the first');
select tests.clear_authentication();
insert into public.check_ins (event_id, user_id) values (:'b', :'ana');
select tests.authenticate_as(:'ana');
select is(tests.shown(), 'Morning B', 'and at the second too: the second');

select * from finish();
rollback;
