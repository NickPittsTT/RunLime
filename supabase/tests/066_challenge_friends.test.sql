-- 21-11 §9: letting friends see that you joined this month's challenge. Mutual follows only, both ways, opt-in, never
-- progress; blocked people never appear; removed with the choice, the account and the month.
begin;
\ir _helpers.psql
select plan(19);

select tests.create_user('ana66@runlime.test') as ana \gset
select tests.create_user('ben66@runlime.test') as ben \gset
select tests.create_user('cal66@runlime.test') as cal \gset
select tests.create_user('dee66@runlime.test') as dee \gset
select tests.create_user('eve66@runlime.test', '1990-01-01', false) as eve \gset

-- ana and ben follow each other; cal follows ana only; dee's follow back is still a request.
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  (:'ana', :'ben', 'accepted', now()), (:'ben', :'ana', 'accepted', now()),
  (:'cal', :'ana', 'accepted', now()),
  (:'ana', :'dee', 'accepted', now()), (:'dee', :'ana', 'pending', null);

create function pg_temp.friends(p_user uuid) returns jsonb language plpgsql as $$
begin perform tests.authenticate_as(p_user); return public.challenge_friends(); end $$;
create function pg_temp.share(p_user uuid, p_on boolean) returns void language plpgsql as $$
begin perform tests.authenticate_as(p_user); perform public.share_challenge(p_on); end $$;

select is(pg_temp.friends(:'ana'), '{"sharing": false, "friends": []}'::jsonb, 'nothing is shared until the person turns it on');
reset role;
select pg_temp.share(:'ben', true); reset role;
select pg_temp.share(:'cal', true); reset role;
select pg_temp.share(:'dee', true); reset role;
select is(pg_temp.friends(:'ana') -> 'friends', '[]'::jsonb, 'someone who is not sharing sees no names');
reset role;
select pg_temp.share(:'ana', true); reset role;
select is(jsonb_array_length(pg_temp.friends(:'ana') -> 'friends'), 1, 'only people who follow each other are listed');
reset role;
select is(pg_temp.friends(:'ana') -> 'friends' -> 0 ->> 'id', :'ben', 'ana sees ben');
reset role;
select is(pg_temp.friends(:'ben') -> 'friends' -> 0 ->> 'id', :'ana', 'and ben sees ana');
reset role;
select is(pg_temp.friends(:'cal') -> 'friends', '[]'::jsonb, 'a one-way follower sees nobody');
reset role;
select is(pg_temp.friends(:'dee') -> 'friends', '[]'::jsonb, 'a follow request is not a friendship');
reset role;
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.friends(:'ana') -> 'friends' -> 0) k), array['avatar_path', 'display_name', 'id', 'nickname'],
  'name, nickname and photo only: no progress, date or profile detail');
reset role;

select pg_temp.share(:'ana', true); reset role;
select is((select count(*)::int from public.challenge_joins where user_id = :'ana'), 1, 'sharing twice keeps one row');

-- Row level security: own rows only, no direct writes.
select tests.authenticate_as(:'ana');
select is((select count(*)::int from public.challenge_joins), 1, 'a person reads only their own row');
select throws_ok(format('insert into public.challenge_joins (user_id, month) values (%L, %L)', :'ana', '2030-01'), '42501', null, 'no direct insert');
select throws_ok('delete from public.challenge_joins', '42501', null, 'no direct delete');
select is(public.export_my_data() -> 'challenge_joins_shown_to_friends' -> 0 ->> 'month', to_char(now() at time zone 'America/Port_of_Spain', 'YYYY-MM'), 'the data download lists the month');
select ok(public.export_my_data() ? 'chats', 'and still has the earlier parts');
reset role;

insert into public.blocks (blocker_id, blocked_id) values (:'ben', :'ana');
select is(pg_temp.friends(:'ana') -> 'friends', '[]'::jsonb, 'a blocked person never appears');
reset role;

select tests.authenticate_as(:'eve');
select throws_ok('select public.share_challenge(true)', '28000', 'Not signed in', 'an account without a profile is refused');
reset role;
set local role anon;
select throws_ok('select public.challenge_friends()', '42501', null, 'signed-out visitors cannot call it');
reset role;

insert into public.challenge_joins (user_id, month) values (:'ana', '2026-01');
select public.purge_challenge_joins();
select is((select count(*)::int from public.challenge_joins where month = '2026-01'), 0, 'past months are removed by the daily job');
select pg_temp.share(:'ana', false); reset role;
select is((select count(*)::int from public.challenge_joins where user_id = :'ana'), 0, 'switching it off removes the row');

select * from finish();
rollback;
