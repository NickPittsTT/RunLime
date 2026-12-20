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
 -- Require enough distance contributors too. Distinct keys keep old clients
 -- from presenting these lower bounds as exact amounts.
 select case when count(distinct user_id)>=v_min and
   count(distinct user_id) filter (where km>0)>=v_min then jsonb_build_object(
   'race_floor',5*(count(distinct event_id)/5),
   'entry_floor',5*(count(*)/5),
   'km_floor',5*floor(sum(km)/5)) end from eligible);
end $$;
revoke execute on function public.club_snapshot(uuid) from public,anon;
grant execute on function public.club_snapshot(uuid) to authenticated;
