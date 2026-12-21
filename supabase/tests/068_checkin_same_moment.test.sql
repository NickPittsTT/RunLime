-- C-82 (scenario S09): two check-ins by the same runner at the same moment. A trigger plays the other request: it saves
-- the runner's check-in after check_in has looked for one but before it writes its own.
begin;
\ir _helpers.psql
select plan(5);

select tests.create_user('ana68@runlime.test') as ana \gset
select tests.create_user('ben68@runlime.test') as ben \gset
insert into public.events (listing_source, slug, name, starts_at, region_id, venue_name, start_lat, start_lng, registration_url, status, published_at)
values ('runlime', 'same-moment-68', 'Same Moment 5K', now() + interval '30 minutes', tests.area_id('Central'), 'Savannah', 10.67, -61.51, 'https://example.org/r', 'published', now())
returning id as race \gset

create function pg_temp.other_request() returns trigger language plpgsql security definer as $$
begin
  if pg_trigger_depth() = 1 and new.user_id = current_setting('test.racer')::uuid then
    insert into public.check_ins (user_id, event_id, lat, lng, accuracy_m, distance_m) values (new.user_id, new.event_id, 10.670, -61.510, 7, 1);
  end if;
  return new;
end $$;
select set_config('test.racer', :'ana', true);
create trigger a_other_request before insert on public.check_ins for each row execute function pg_temp.other_request();

select tests.authenticate_as(:'ana');
select public.check_in(:'race', 10.67, -61.51, 10) as answer \gset
select is(:'answer'::jsonb ->> 'result', 'already', 'the later of two simultaneous check-ins is told "already", not given an error');
select isnt(:'answer'::jsonb ->> 'checked_in_at', null, 'with the time of the first');
select is((select count(*)::int from public.check_ins where event_id = :'race'), 1, 'one check-in is kept');
select is((select accuracy_m from public.check_ins where event_id = :'race'), 7, 'and it is the first one');
select tests.authenticate_as(:'ben');
select is(public.check_in(:'race', 10.67, -61.51, 10) ->> 'result', 'ok', 'everyone else checks in as before');

select * from finish();
rollback;
