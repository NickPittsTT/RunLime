-- 21-11 §9: monthly challenges are personal and live on the phone. A person may choose to let friends (people they
-- follow who follow them back) see THAT they joined this month's challenge. The server keeps the account and the month:
-- no progress, no Coach data, no board. Rows go when the person switches it off, when their account is deleted, and
-- after the month ends (daily job).
create table public.challenge_joins (
  user_id uuid not null references public.profiles (id) on delete cascade,
  month text not null check (month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  joined_at timestamptz not null default now(),
  primary key (user_id, month)
);
create index challenge_joins_month_idx on public.challenge_joins (month);
alter table public.challenge_joins enable row level security;
revoke all on public.challenge_joins from anon, authenticated;
grant select on public.challenge_joins to authenticated;
create policy "own challenge joins" on public.challenge_joins for select to authenticated using (user_id = (select auth.uid()));

create function public.challenge_month() returns text
language sql stable set search_path = '' as $$
  select to_char(now() at time zone 'America/Port_of_Spain', 'YYYY-MM')
$$;
revoke execute on function public.challenge_month() from public, anon, authenticated;

create function public.share_challenge(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if coalesce(p_on, false) then
    insert into public.challenge_joins (user_id, month) values (v_uid, public.challenge_month()) on conflict do nothing;
  else
    delete from public.challenge_joins where user_id = v_uid;
  end if;
end $$;

-- Friends who also chose to be seen this month. Someone who is not sharing sees no names (it works both ways).
create function public.challenge_friends() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_sharing boolean;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  v_sharing := exists (select 1 from public.challenge_joins where user_id = v_uid and month = public.challenge_month());
  return jsonb_build_object('sharing', v_sharing, 'friends', case when not v_sharing then '[]'::jsonb else (
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'nickname', p.nickname, 'avatar_path', p.avatar_path)
                              order by p.display_name, p.id), '[]'::jsonb)
      from public.challenge_joins j
      join public.follows a on a.follower_id = v_uid and a.followee_id = j.user_id and a.status = 'accepted'
      join public.follows b on b.follower_id = j.user_id and b.followee_id = v_uid and b.status = 'accepted'
      join public.profiles p on p.id = j.user_id
     where j.month = public.challenge_month() and not public.is_blocked_between(v_uid, j.user_id)) end);
end $$;

create function public.purge_challenge_joins() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.challenge_joins where month < public.challenge_month();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.purge_challenge_joins() from public, anon, authenticated;
select cron.schedule('purge-challenge-joins', '47 4 * * *', $$select public.purge_challenge_joins()$$);

-- Data download: the month(s) a person let friends see.
alter function public.export_my_data() rename to export_my_data_before_challenges;
revoke execute on function public.export_my_data_before_challenges() from public, anon, authenticated;
create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return public.export_my_data_before_challenges() || jsonb_build_object(
    'challenge_joins_shown_to_friends', (select coalesce(jsonb_agg(jsonb_build_object('month', j.month, 'joined_at', j.joined_at) order by j.month), '[]'::jsonb)
                                           from public.challenge_joins j where j.user_id = auth.uid()));
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.share_challenge(boolean)', 'public.challenge_friends()', 'public.export_my_data()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
