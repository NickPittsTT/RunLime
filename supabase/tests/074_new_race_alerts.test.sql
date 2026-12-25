-- Q27 (owner, 25 Dec 2026) and IR-N05, IR-N06 (independent review 2026-12-25-01): new-race alerts (all races) and registration
-- deadline reminders are on by default, also without saved settings or preferences; All, Only my preferences and Off all work;
-- one notice for each race, once, also when it is published after a rejection.
begin;
\ir _helpers.psql
select plan(34);

select tests.create_user('admin74@runlime.test') as admin \gset
select tests.create_user('none74@runlime.test') as none \gset
select tests.create_user('new74@runlime.test') as new \gset
select tests.create_user('match74@runlime.test') as match \gset
select tests.create_user('far74@runlime.test') as far \gset
select tests.create_user('empty74@runlime.test') as empty \gset
select tests.create_user('off74@runlime.test') as off \gset
select tests.create_user('old74@runlime.test') as old \gset
insert into public.user_roles values (:'admin', 'platform_admin');

select tests.authenticate_as(:'new');
select is((select smart_races and smart_deadlines from public.notification_settings), true, 'a new account has both on, and an app that reads its settings sees that');
select tests.clear_authentication();
delete from public.notification_settings where user_id = :'none';

-- The three choices as an app saves them. (The function keeps this file running on the code from before the choice existed.)
create function tests.choose(p_user uuid, p_on boolean, p_scope text default null) returns text language plpgsql as $$
begin
  perform tests.authenticate_as(p_user);
  insert into public.notification_settings (user_id, smart_races) values (p_user, p_on) on conflict (user_id) do update set smart_races = excluded.smart_races;
  if p_scope is not null then execute 'update public.notification_settings set smart_races_scope = $2 where user_id = $1' using p_user, p_scope; end if;
  perform tests.clear_authentication();
  return 'saved';
exception when others then
  perform tests.clear_authentication();
  return sqlstate;
end $$;
create function tests.alerts(p_user uuid, p_race uuid, p_deadline boolean default false) returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.notifications where user_id = p_user and kind = 'smart_race' and data ->> 'event_id' = p_race::text and (data ->> 'deadline')::boolean = p_deadline
$$;
insert into public.user_preferences (user_id, region_ids, distance_km) values
  (:'match', array[tests.area_id('Central')], array[5]::numeric[]), (:'far', array[tests.area_id('Tobago')], array[21.1]::numeric[]);
select is(tests.choose(:'match', true, 'preferences'), 'saved', 'Only my preferences is saved by the person');
select is(tests.choose(:'far', true, 'preferences'), 'saved', 'by another too');
select is(tests.choose(:'empty', true, 'preferences'), 'saved', 'and by someone without any preferences');
select is(tests.choose(:'off', false), 'saved', 'Off is saved');
select is(tests.choose(:'off', false, 'everything'), '23514', 'anything else is refused');
-- Build 11 saves its two switches and knows nothing of the choice.
select tests.authenticate_as(:'old');
insert into public.notification_settings (user_id, smart_races, smart_deadlines) values (:'old', true, false)
  on conflict (user_id) do update set smart_races = excluded.smart_races, smart_deadlines = excluded.smart_deadlines;
select is((select smart_races and not smart_deadlines from public.notification_settings), true, 'build 11 can still save its two switches');
select tests.clear_authentication();

\set ev '{"starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Alert Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
create function tests.race(p_admin uuid, p_name text, p_ev jsonb) returns uuid language plpgsql as $$
declare v uuid; begin
  perform tests.authenticate_as(p_admin, 'aal2');
  v := public.save_event(null, p_ev || jsonb_build_object('name', p_name, 'listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]');
  perform tests.clear_authentication(); return v; end $$;
create function tests.review(p_admin uuid, p_race uuid, p_to text) returns void language plpgsql as $$
begin
  perform tests.authenticate_as(p_admin, 'aal2');
  perform public.review_event(p_race, p_to::public.event_status, 'Not enough detail', true, true);
  perform tests.clear_authentication(); end $$;

select tests.race(:'admin', 'Alert One 5K', :'ev') as one \gset
select tests.race(:'admin', 'Alert Two 5K', :'ev') as two \gset
select is(tests.alerts(:'none', :'one'), 0, 'a saved draft tells nobody');
select tests.review(:'admin', :'one', 'published');
select tests.review(:'admin', :'two', 'published');
select is(tests.alerts(:'none', :'one'), 1, 'All by default: someone with no settings and no preferences is told');
select is(tests.alerts(:'new', :'one'), 1, 'and a new account');
select is(tests.alerts(:'old', :'one'), 1, 'and someone who switched it on in build 11, whatever their preferences');
select is(tests.alerts(:'match', :'one'), 1, 'Only my preferences: a race that matches');
select is(tests.alerts(:'far', :'one'), 0, 'not one that does not');
select is(tests.alerts(:'empty', :'one'), 0, 'and none without preferences to match');
select is(tests.alerts(:'off', :'one'), 0, 'Off: none');
select is(tests.alerts(:'none', :'two'), 1, 'two races published together: one notice for each');
select is((select title || ' / ' || body from public.notifications where user_id = :'none' and data ->> 'event_id' = :'one'), 'New race on the calendar / Alert One 5K', 'the title does not say it is in their area');
select is((select title || ' / ' || body from public.notifications where user_id = :'match' and data ->> 'event_id' = :'one'), 'New race in your area / Alert One 5K', 'unless it was matched');

-- Once for each race.
update public.events set description = 'Edited' where id = :'one';
select tests.review(:'admin', :'one', 'unpublished');
select tests.review(:'admin', :'one', 'published');
select is(tests.alerts(:'none', :'one'), 1, 'an edit, and taking it off and putting it back, tells nobody again');

-- IR-N05: rejected first.
select tests.race(:'admin', 'Alert Three 5K', :'ev') as three \gset
update public.events set status = 'pending_approval' where id = :'three';
select tests.review(:'admin', :'three', 'rejected');
select is(tests.alerts(:'none', :'three'), 0, 'a rejected race tells nobody');
select tests.review(:'admin', :'three', 'published');
select is(tests.alerts(:'none', :'three'), 1, 'IR-N05: published after the rejection: told');
select is(tests.alerts(:'match', :'three'), 1, 'also with Only my preferences');
select tests.race(:'admin', 'Alert Four 5K', :'ev') as four \gset
update public.events set status = 'pending_approval' where id = :'four';
select tests.review(:'admin', :'four', 'rejected');
update public.events set status = 'pending_approval' where id = :'four';
select tests.review(:'admin', :'four', 'published');
select is(tests.alerts(:'none', :'four'), 1, 'rejected, sent in again and approved: once');
select tests.review(:'admin', :'four', 'unpublished');
update public.events set status = 'pending_approval' where id = :'four';
select tests.review(:'admin', :'four', 'rejected');
select tests.review(:'admin', :'four', 'published');
select is(tests.alerts(:'none', :'four'), 1, 'a race that was published before and rejected later: not again');

-- Registration deadlines: their own switch, on by default.
select is((select count(*)::int from public.notifications where kind = 'smart_race' and (data ->> 'deadline')::boolean), 0, 'no deadline reminder so far');
update public.events set registration_closes_at = now() + interval '2 hours' where id = :'one';
select public.send_deadlines();
select public.send_deadlines();
select is(tests.alerts(:'none', :'one', true), 1, 'deadline reminder without settings or preferences, once');
select is(tests.alerts(:'new', :'one', true), 1, 'and for a new account');
select is(tests.alerts(:'old', :'one', true), 0, 'not with the deadline switch off');
select is(tests.alerts(:'off', :'one', true), 1, 'new races Off leaves the deadline switch alone');
select is(tests.alerts(:'match', :'one', true), 1, 'Only my preferences covers deadlines too: a match');
select is(tests.alerts(:'far', :'one', true), 0, 'and not the others');

-- Nothing is sent afterwards for races that were already there.
select tests.create_user('late74@runlime.test') as late \gset
select is((select count(*)::int from public.notifications where user_id = :'late'), 0, 'future races only: a later account gets nothing for them');
select ok(not has_function_privilege('authenticated', 'public.smart_matches(uuid,boolean)', 'execute'), 'nobody can send alerts through the API');
select is((select count(*)::int from public.profiles p where p.id = :'none' and not exists (select 1 from public.notification_settings s where s.user_id = p.id)), 1, 'the person without settings really had none');

select * from finish();
rollback;
