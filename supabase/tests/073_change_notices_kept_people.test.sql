-- IR-N01 and IR-N02 (independent review 2026-12-25-01): a postponement deletes check-ins, and until now only the inbox notice
-- "Check in again" still named the person. So a second new date reached nobody who had only checked in, and a deleted notice
-- ended every later one. Now a lasting record (race_checkin_people) names them. One notice for each change, for each person.
begin;
\ir _helpers.psql
select plan(38);

select tests.create_user('admin73@runlime.test') as admin \gset
select tests.create_user('ana73@runlime.test') as ana \gset
select tests.create_user('bob73@runlime.test') as bob \gset
select tests.create_user('cat73@runlime.test') as cat \gset
select tests.create_user('dan73@runlime.test') as dan \gset
select tests.create_user('eve73@runlime.test') as eve \gset
select tests.create_user('fay73@runlime.test') as fay \gset
select tests.create_user('gus73@runlime.test') as gus \gset
insert into public.user_roles values (:'admin', 'platform_admin');
insert into public.notification_settings (user_id, race_changes) values (:'fay', false) on conflict (user_id) do update set race_changes = false;

\set ev '{"name":"Lasting 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Lasting Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
update public.events set starts_at = now() + interval '30 minutes' where id = :'race';

create function tests.n(p_user uuid, p_kind text) returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.notifications where user_id = p_user and kind::text = p_kind
$$;
create function tests.change(p_admin uuid, p_race uuid, p_status text, p_reason text, p_at timestamptz default null) returns void language plpgsql as $$
begin
  perform tests.authenticate_as(p_admin, 'aal2');
  perform public.change_event_status(p_race, p_status::public.event_status, p_reason, p_at);
  perform tests.clear_authentication();
end $$;

-- Ana only checks in; Bob only asks for help; Cat is Going and checked in; Dan checks in; Eve is Going; Fay has race changes off.
insert into public.rsvps (user_id, event_id, status) values (:'cat', :'race', 'going'), (:'eve', :'race', 'going');
select tests.authenticate_as(:'ana');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'Ana checks in, without answering Going');
select tests.authenticate_as(:'cat');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'Cat is Going and checks in');
select tests.clear_authentication();
insert into public.check_ins (user_id, event_id) values (:'dan', :'race'), (:'fay', :'race');
select tests.authenticate_as(:'bob');
select is(public.check_in(:'race', 10.6900, -61.5100, 10) ->> 'result', 'too_far', 'Bob is too far away');
select isnt(public.request_checkin_help(:'race', 'At the start tent'), null, 'Bob asks for help');
select tests.clear_authentication();

-- First new date.
select tests.change(:'admin', :'race', 'postponed', 'Flooding on the course', now() + interval '2 days');
select is(tests.n(:'ana', 'checkin_update'), 1, 'first new date: Ana is told to check in again');
select is(tests.n(:'ana', 'race_postponed'), 0, 'and only once');
select is(tests.n(:'cat', 'checkin_update'), 1, 'Cat, Going and checked in, is told to check in again');
select is(tests.n(:'cat', 'race_postponed'), 0, 'and does not get a second notice about the same change');
select ok((select body like '%Flooding on the course%' and title like 'Check in again: %' from public.notifications where user_id = :'cat' and kind = 'checkin_update'), 'the one she gets has the reason too');
select is(tests.n(:'eve', 'race_postponed'), 1, 'Eve, Going only, is told as before');

-- They delete their notices, and Dan answers Not going.
select tests.authenticate_as(:'ana');
delete from public.notifications where kind = 'checkin_update';
select is(tests.n(:'ana', 'checkin_update'), 0, 'Ana deletes the notice');
select tests.clear_authentication();
delete from public.notifications where user_id in (:'bob', :'cat') and kind = 'checkin_update';
insert into public.rsvps (user_id, event_id, status) values (:'dan', :'race', 'not_going');

-- Second new date, nobody checked in.
select tests.change(:'admin', :'race', 'postponed', 'Bridge still closed', now() + interval '5 days');
select is(tests.n(:'ana', 'race_postponed'), 1, 'IR-N01: the second new date reaches Ana');
select ok((select title like 'Lasting 5K is postponed to %' and body = 'Bridge still closed' from public.notifications where user_id = :'ana' and kind = 'race_postponed'), 'with the new date and the reason');
select is(tests.n(:'bob', 'race_postponed'), 1, 'and Bob, who had asked for help');
select is(tests.n(:'cat', 'race_postponed'), 1, 'and Cat, once');
select is(tests.n(:'eve', 'race_postponed'), 2, 'and Eve, one for each date');
select is(tests.n(:'dan', 'race_postponed'), 0, 'not Dan, who answered Not going');
select is(tests.n(:'fay', 'race_postponed'), 0, 'not Fay, who switched race changes off');
select is(tests.n(:'gus', 'race_postponed'), 0, 'and not someone who was never there');
select tests.change(:'admin', :'race', 'postponed', 'Bridge still closed, really', now() + interval '5 days');
select is(tests.n(:'ana', 'race_postponed'), 1, 'the same date saved again tells nobody');
select tests.change(:'admin', :'race', 'postponed', 'Third date now', now() + interval '6 days');
select is(tests.n(:'ana', 'race_postponed'), 2, 'a third date does');

-- IR-N02: with every notice deleted, later changes still arrive, once.
delete from public.notifications where user_id in (:'ana', :'bob', :'cat');
select tests.change(:'admin', :'race', 'cancelled', 'Course not available');
select is(tests.n(:'ana', 'race_cancelled'), 1, 'IR-N02: cancelled reaches Ana with her notices deleted');
select is(tests.n(:'bob', 'race_cancelled'), 1, 'and Bob');
select is(tests.n(:'cat', 'race_cancelled'), 1, 'and Cat, once');
select is(tests.n(:'dan', 'race_cancelled'), 0, 'not Dan');
delete from public.notifications where user_id in (:'ana', :'bob', :'cat');
select tests.change(:'admin', :'race', 'published', null);
select is(tests.n(:'ana', 'race_back_on'), 1, 'back on reaches Ana');
select is(tests.n(:'bob', 'race_back_on'), 1, 'and Bob');
select is(tests.n(:'gus', 'race_back_on'), 0, 'and not someone who was never there');

-- Checked in again, then postponed again: "Check in again", once.
select tests.authenticate_as(:'ana');
select is(public.check_in(:'race', 10.6705, -61.5100, 10) ->> 'result', 'ok', 'Ana checks in again');
select tests.clear_authentication();
delete from public.notifications where user_id = :'ana';
select tests.change(:'admin', :'race', 'postponed', 'Flooding once more');
select is(tests.n(:'ana', 'checkin_update'), 1, 'postponed again: check in again');
select is(tests.n(:'ana', 'race_postponed'), 0, 'once');
select tests.change(:'admin', :'race', 'postponed', 'New date at last', now() + interval '9 days');
select is(tests.n(:'ana', 'race_postponed'), 1, 'and the date that was still to come reaches her');

-- The record is the server's own: not readable or writable by apps, in the person's data copy, and gone with the account.
select ok(to_regclass('public.race_checkin_people') is not null
          and not has_table_privilege('authenticated', to_regclass('public.race_checkin_people'), 'select,insert,update,delete')
          and not has_table_privilege('anon', to_regclass('public.race_checkin_people'), 'select,insert,update,delete'), 'apps cannot reach the record');
select tests.authenticate_as(:'ana');
select is(public.export_my_data() -> 'race_change_notices_kept_for' -> 0 ->> 'race', 'Lasting 5K', 'it is in the copy of her data');
select tests.authenticate_as(:'gus');
select is(public.export_my_data() -> 'race_change_notices_kept_for', '[]'::jsonb, 'and only her own');
select tests.clear_authentication();
create function tests.kept(p_user uuid) returns int language plpgsql as $$
declare n int; begin execute 'select count(*) from public.race_checkin_people where user_id = $1' into n using p_user; return n; exception when undefined_table then return -1; end $$;
select is(tests.kept(:'ana'), 1, 'one row for each race and person');
delete from auth.users where id = :'ana';
select is(tests.kept(:'ana'), 0, 'deleted with the account');
select is(tests.kept(:'dan'), 1, 'other people''s rows stay');

select * from finish();
rollback;
