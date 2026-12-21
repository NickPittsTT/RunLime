-- Scenario S09 (staging load check, 21 Dec 2026): two check-ins by the same runner at the same moment kept one row, as
-- they should, but the second request got a raw "duplicate key" error. It now answers "already", like any other repeat.
-- Everything else in check_in is unchanged; grants are kept by create or replace.
create or replace function public.check_in(p_event uuid, p_lat double precision, p_lng double precision, p_accuracy_m double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_eval jsonb; v_result text; v_existing public.check_ins; v_id uuid; v_attempt uuid;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Location not available' using errcode = '22023';
  end if;
  select * into v_existing from public.check_ins where user_id = v_uid and event_id = p_event;
  if found then
    return jsonb_build_object('result', 'already', 'checked_in_at', v_existing.checked_in_at);
  end if;
  if (select count(*) from public.checkin_attempts where user_id = v_uid and event_id = p_event and created_at > now() - interval '1 day')
     >= public.setting_int('checkin.max_attempts_per_day', 20) then
    raise exception 'Too many check-in attempts for this race today. Use "I''m here but can''t check in".' using errcode = 'P0429';
  end if;
  v_eval := public.checkin_evaluate(p_event, p_lat, p_lng, p_accuracy_m, now());
  v_result := v_eval ->> 'result';
  if v_result = 'not_found' then
    raise exception 'Race not found' using errcode = 'P0002';
  end if;
  if v_result = 'ok' then
    insert into public.check_ins (user_id, event_id, lat, lng, accuracy_m, distance_m)
    values (v_uid, p_event, round(p_lat::numeric, 3), round(p_lng::numeric, 3), round(p_accuracy_m)::int, (v_eval ->> 'distance_m')::int)
    on conflict (user_id, event_id) do nothing
    returning id into v_id;
    if v_id is null then
      -- The same runner's other request got there first (double tap, retry on a weak signal).
      select * into v_existing from public.check_ins where user_id = v_uid and event_id = p_event;
      return jsonb_build_object('result', 'already', 'checked_in_at', v_existing.checked_in_at);
    end if;
    return v_eval || jsonb_build_object('check_in_id', v_id);
  end if;
  insert into public.checkin_attempts (user_id, event_id, lat, lng, accuracy_m, distance_m, reason)
  values (v_uid, p_event, round(p_lat::numeric, 3), round(p_lng::numeric, 3), round(p_accuracy_m)::int, (v_eval ->> 'distance_m')::int, v_result)
  returning id into v_attempt;
  return v_eval || jsonb_build_object('attempt_id', v_attempt);
end $$;
