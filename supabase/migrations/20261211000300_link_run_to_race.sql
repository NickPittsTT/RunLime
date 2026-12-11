-- Owner test A5.2 (message 2026-12-11-01): Start offers "Link this run to [race]" (on by default) when the runner is
-- checked in to a race today. Until now the link was made silently on upload (run started inside the check-in window
-- of a race the runner checked in to), so there was nothing to see on Start.

-- The race a run started now would be linked to: a check-in whose window (same settings as check-in) includes now.
create function public.my_race_to_link() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('event_id', e.id, 'name', e.name)
    from public.check_ins c join public.events e on e.id = c.event_id
   where c.user_id = auth.uid()
     and now() between e.starts_at - make_interval(mins => public.setting_int('checkin.window_before_min', 60))
                   and e.starts_at + make_interval(mins => public.setting_int('checkin.window_after_min', 180))
   order by abs(extract(epoch from now() - e.starts_at)) limit 1
$$;
revoke execute on function public.my_race_to_link() from public, anon;
grant execute on function public.my_race_to_link() to authenticated;

create or replace function public.upsert_run(p_run jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := (p_run ->> 'id')::uuid;
  v_start timestamptz := (p_run ->> 'started_at')::timestamptz;
  v_end timestamptz := (p_run ->> 'ended_at')::timestamptz;
  v_dist int := (p_run ->> 'distance_m')::int;
  v_moving int := (p_run ->> 'moving_seconds')::int;
  v_elapsed int := (p_run ->> 'elapsed_seconds')::int;
  v_owner uuid;
  v_ci public.check_ins;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not public.has_feature('tracker') then
    raise exception 'The run tracker is not included in your plan' using errcode = '42501';
  end if;
  if v_id is null or v_start is null or v_end is null or v_end < v_start or v_start > now() + interval '10 minutes' then
    raise exception 'Run times are not valid' using errcode = '22023';
  end if;
  if v_dist is null or v_dist < 0 or v_dist > public.setting_int('runs.max_distance_km', 300) * 1000 then
    raise exception 'Run distance is not valid' using errcode = '22023';
  end if;
  if v_moving is null or v_elapsed is null or v_moving < 0 or v_elapsed < 0 or v_moving > extract(epoch from v_end - v_start) + 60 then
    raise exception 'Run duration is not valid' using errcode = '22023';
  end if;
  select user_id into v_owner from public.runs where id = v_id;
  if v_owner is not null and v_owner <> v_uid then
    raise exception 'Run not found' using errcode = 'P0002';
  end if;
  -- The phone sends link_event_id when the runner chose on Start (owner A5.2): null = "don't link"; a race id =
  -- link to that race (still only if checked in and the run started inside its window). Older apps: automatic.
  select c.* into v_ci from public.check_ins c join public.events e on e.id = c.event_id
   where c.user_id = v_uid
     and (not (p_run ? 'link_event_id') or c.event_id = (p_run ->> 'link_event_id')::uuid)
     and v_start between e.starts_at - make_interval(mins => public.setting_int('checkin.window_before_min', 60))
                     and e.starts_at + make_interval(mins => public.setting_int('checkin.window_after_min', 180))
   order by abs(extract(epoch from v_start - e.starts_at)) limit 1;
  insert into public.runs (id, user_id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits,
                           steps, calories_est, calories_basis, route_polyline, point_count, event_id, check_in_id, device_meta)
  values (v_id, v_uid, v_start, v_end, v_dist, v_moving, v_elapsed, nullif((p_run ->> 'avg_pace_sec_per_km')::int, 0),
          coalesce(p_run -> 'splits', '[]'::jsonb), (p_run ->> 'steps')::int, (p_run ->> 'calories_est')::int, p_run ->> 'calories_basis',
          p_run ->> 'route_polyline', coalesce((p_run ->> 'point_count')::int, 0), v_ci.event_id, v_ci.id,
          coalesce(p_run -> 'device_meta', '{}'::jsonb) - 'location' - 'email')
  on conflict (id) do update set
    ended_at = excluded.ended_at, distance_m = excluded.distance_m, moving_seconds = excluded.moving_seconds,
    elapsed_seconds = excluded.elapsed_seconds, avg_pace_sec_per_km = excluded.avg_pace_sec_per_km, splits = excluded.splits,
    steps = excluded.steps, calories_est = excluded.calories_est, calories_basis = excluded.calories_basis,
    route_polyline = excluded.route_polyline, point_count = excluded.point_count, event_id = excluded.event_id,
    check_in_id = excluded.check_in_id, updated_at = now();
  return v_id;
end $$;
