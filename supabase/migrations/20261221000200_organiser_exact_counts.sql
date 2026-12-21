-- Phase 7 MR7-03 (owner decision 2026-12-21-05, map C-18).
-- The event team (organiser or admin of THIS event) sees exact going, maybe and
-- attended counts from one person: no minimum, no rounding. Counts alone name
-- no one and organisers need to see a late rush. Counted race entries keep the
-- contributor floor and bands of 5 (not covered by the decision). Club and team
-- dashboards (club_snapshot) are unchanged: floor of 5 and bands of 5.
create or replace function public.event_tools(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare minimum integer:=greatest(5,public.setting_int('clubs.leaderboard_min_members',5));
begin
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 return jsonb_build_object(
 'deadline',(select registration_closes_at from public.events where id=p_event),
 'stats',case when public.feature_open('organiser_analytics') then jsonb_build_object(
   'going',(select coalesce(sum(adults),0)::integer from public.rsvps where event_id=p_event and status='going'),
   'maybe',(select coalesce(sum(adults),0)::integer from public.rsvps where event_id=p_event and status='maybe'),
   'attended',(select count(*)::integer from public.check_ins where event_id=p_event),
   'results',(select case when count(distinct user_id)>=minimum then 5*(count(*)/5) end from public.race_activity() where event_id=p_event)) end,
 'price',null::numeric,'instructions',null::text,
 'renewable',exists(select 1 from public.events where id=p_event and status='published'
    and starts_at>now() and (featured_until is null or featured_until<=now())),
 'order',(select to_jsonb(o) from public.featured_orders o where o.event_id=p_event));
end $$;
revoke execute on function public.event_tools(uuid) from public,anon;
grant execute on function public.event_tools(uuid) to authenticated;
