alter table public.events add column registration_closes_at timestamptz;
alter table public.notification_settings add column smart_races boolean not null default false,
 add column smart_deadlines boolean not null default false;
insert into public.app_settings(key,value,is_public,description) values
 ('smart.deadline_hours','48',true,'Advance notice of registration closing'),
 ('club.announcement_minutes','60',true,'Minimum minutes between announcements per club'),
 ('club.announcement_length','400',true,'Maximum length of a club announcement'),
 ('health.lookback_days','14',true,'Days to read during a foreground Health Connect import'),
 ('health.band_edges','[100,120,140,160]',true,'Descriptive heart-rate bands, beats per minute');

-- New publications use the same area and distance rules as the calendar.
create function public.smart_matches(p_event uuid,p_deadline boolean) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
 if not public.feature_open('smart_alerts') then return; end if;
 select * into e from public.events where id=p_event and status='published' and starts_at>now();
 if not found or e.registration_closes_at<=now() then return; end if;
 insert into public.notifications(user_id,kind,title,body,data)
 select n.user_id,'smart_race',case when p_deadline then 'Registration closes soon' else 'New race in your area' end,
 e.name || case when p_deadline then ' · ' || to_char(e.registration_closes_at at time zone 'America/Port_of_Spain','DD Mon HH24:MI') || ' TT' else '' end,
 jsonb_build_object('event_id',e.id,'deadline',p_deadline)
 from public.notification_settings n join public.user_preferences p using(user_id)
 where (case when p_deadline then n.smart_deadlines else n.smart_races end)
 and e.region_id=any(p.region_ids)
 and exists(select 1 from public.event_distances d cross join unnest(p.distance_km) k
   where d.event_id=e.id and ((k=0 and d.distance_km<5) or (k>0 and abs(d.distance_km-k)<=0.5)));
end $$;
revoke execute on function public.smart_matches(uuid,boolean) from public,anon,authenticated;
create function public.new_race_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='published' and (tg_op='INSERT' or (old.status in ('pending_approval','draft') and old.published_at is null))
 then perform public.smart_matches(new.id,false); end if;
 return new;
end $$;
revoke execute on function public.new_race_alert() from public,anon,authenticated;
create trigger phase7_race_alert after insert or update of status on public.events for each row execute function public.new_race_alert();

-- One marker per deadline, independent of whether a user deletes their inbox entry.
alter table public.events add column deadline_sent_for timestamptz;
create function public.send_deadlines() returns void language plpgsql security definer set search_path='' as $$
declare event_id uuid;
begin
 if not public.feature_open('smart_alerts') then return; end if;
 for event_id in update public.events set deadline_sent_for=registration_closes_at
   where status='published' and registration_closes_at>now() and registration_closes_at<=starts_at
   and registration_closes_at<=now()+make_interval(hours=>public.setting_int('smart.deadline_hours',48))
   and deadline_sent_for is distinct from registration_closes_at returning id
 loop perform public.smart_matches(event_id,true); end loop;
end $$;
revoke execute on function public.send_deadlines() from public,anon,authenticated;
select cron.schedule('smart-registration-deadlines','*/15 * * * *',$$select public.send_deadlines()$$);

-- Only signed-in approved members see a dashboard. No individual results or routes.
create function public.club_snapshot(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_kind text; v_min integer:=public.setting_int('clubs.leaderboard_min_members',5);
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

alter table public.clubs add column last_announcement_at timestamptz;
create function public.announce_club(p_club uuid,p_text text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_club_leader(p_club) or not public.feature_open('announcements') then
 raise exception 'Leader access required' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_text,''))) not between 1 and public.setting_int('club.announcement_length',400)
 or public.has_blocked_words(p_text) then raise exception 'Check announcement text' using errcode='22023'; end if;
 update public.clubs set last_announcement_at=now() where id=p_club and archived_at is null
 and (last_announcement_at is null or last_announcement_at<=now()-make_interval(mins=>public.setting_int('club.announcement_minutes',60)));
 if not found then raise exception 'Please wait before sending again' using errcode='22023'; end if;
 insert into public.notifications(user_id,kind,title,body,data)
 select m.user_id,'club_news',left(c.name,140),btrim(p_text),jsonb_build_object('club_id',p_club)
 from public.club_members m join public.clubs c on c.id=m.club_id left join public.notification_settings n on n.user_id=m.user_id
 where m.club_id=p_club and m.status='approved' and coalesce(n.clubs,true)
 and not public.is_blocked_between(auth.uid(),m.user_id);
end $$;
revoke execute on function public.announce_club(uuid,text) from public,anon;
grant execute on function public.announce_club(uuid,text) to authenticated;
