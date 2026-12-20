-- CX-25. Bound each cell by different contributors, never by party size.
-- Return a lower bound in bands of five, including for MFA admins.
create or replace function public.event_tools(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare minimum integer:=greatest(5,public.setting_int('clubs.leaderboard_min_members',5));
begin
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 return jsonb_build_object(
 'deadline',(select registration_closes_at from public.events where id=p_event),
 'stats',case when public.feature_open('organiser_analytics') then jsonb_build_object(
   'going',(select case when count(distinct user_id)>=minimum then 5*(sum(adults)/5) end from public.rsvps where event_id=p_event and status='going'),
   'maybe',(select case when count(distinct user_id)>=minimum then 5*(sum(adults)/5) end from public.rsvps where event_id=p_event and status='maybe'),
   'attended',(select case when count(distinct user_id)>=minimum then 5*(count(*)/5) end from public.check_ins where event_id=p_event),
   'results',(select case when count(distinct user_id)>=minimum then 5*(count(*)/5) end from public.race_activity() where event_id=p_event)) end,
 'price',null::numeric,'instructions',null::text,
 'renewable',exists(select 1 from public.events where id=p_event and status='published'
    and starts_at>now() and (featured_until is null or featured_until<=now())),
 'order',(select to_jsonb(o) from public.featured_orders o where o.event_id=p_event));
end $$;

create or replace function public.club_snapshot(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_kind text; v_min integer:=greatest(5,public.setting_int('clubs.leaderboard_min_members',5));
begin
 select c.kind into v_kind from public.clubs c join public.club_members m on m.club_id=c.id
 where c.id=p_club and c.archived_at is null and m.user_id=auth.uid() and m.status='approved';
 if not found or not public.feature_open(case when v_kind='team' then 'workplace' else 'club_dashboard' end)
 then raise exception 'Members only' using errcode='42501'; end if;
 return (with eligible as (
 select a.* from public.race_activity() a join public.club_members m on m.user_id=a.user_id
 join public.profiles p on p.id=a.user_id and p.leaderboard_opt_in
 where m.club_id=p_club and m.status='approved' and (v_kind='team' or m.is_primary)
 and a.at>=date_trunc('year',now(),'America/Port_of_Spain') and a.at<=now())
 select case when count(distinct user_id)>=v_min then jsonb_build_object('races',count(distinct event_id),
 'entries',count(*),'km',round(coalesce(sum(km),0),2)) end from eligible);
end $$;
revoke execute on function public.club_snapshot(uuid) from public,anon;
grant execute on function public.club_snapshot(uuid) to authenticated;
