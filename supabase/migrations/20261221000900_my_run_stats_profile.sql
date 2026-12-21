-- MR7-08 (Main Reviewer Part 3, owner message 2026-12-21-19): my_run_stats also needs a completed profile, like the
-- other run functions. The rest is unchanged from 20261221000800.
create or replace function public.my_run_stats(p_pending uuid[] default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if cardinality(p_pending) > 5000 then
    raise exception 'Too many runs' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'runs', (select count(*) from public.runs where user_id = v_uid and activity_type = 'run'),
    'walks', (select count(*) from public.runs where user_id = v_uid and activity_type = 'walk'),
    'distance_m', (select coalesce(sum(distance_m), 0) from public.runs where user_id = v_uid),
    'moving_seconds', (select coalesce(sum(moving_seconds), 0) from public.runs where user_id = v_uid),
    'races_attended', (select count(*) from public.check_ins where user_id = v_uid),
    'on_server', (select coalesce(jsonb_agg(id), '[]'::jsonb) from public.runs where user_id = v_uid and id = any (p_pending)),
    'pbs', (
      with r as (
        select id, started_at, splits from public.runs
         where user_id = v_uid and activity_type = 'run' and speed_status in ('counted', 'approved')
           and not exists (select 1 from jsonb_array_elements(splits) x
                            where jsonb_typeof(x) <> 'number' or (x #>> '{}')::numeric <= 0)
      ), s as (
        select r.id, r.started_at, x.o, x.v::numeric v
          from r, jsonb_array_elements_text(r.splits) with ordinality as x(v, o)
      ), w as (
        select id, started_at, v s1,
               sum(v) over (partition by id order by o rows between 4 preceding and current row) s5,
               count(*) over (partition by id order by o rows between 4 preceding and current row) c5,
               sum(v) over (partition by id order by o rows between 9 preceding and current row) s10,
               count(*) over (partition by id order by o rows between 9 preceding and current row) c10
          from s
      ), c as (
        select 1 km, round(s1)::int seconds, id, started_at from w
        union all select 5, round(s5)::int, id, started_at from w where c5 = 5
        union all select 10, round(s10)::int, id, started_at from w where c10 = 10
      ), best as (
        select distinct on (km) km, seconds, id, started_at from c order by km, seconds, started_at
      )
      select coalesce(jsonb_agg(jsonb_build_object('km', km, 'seconds', seconds, 'run_id', id, 'started_at', started_at) order by km), '[]'::jsonb)
        from best));
end $$;
revoke execute on function public.my_run_stats(uuid[]) from public, anon;
grant execute on function public.my_run_stats(uuid[]) to authenticated;
