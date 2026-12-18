insert into public.app_settings(key,value,is_public,description) values
 ('steps.history_days','30',true,'Daily totals within the ordinary health read window'),
 ('steps.refresh_seconds','300',true,'Refresh daily totals while the screen is open');

-- No subscriber records in this release. Future verified grants must belong to the recipient.
create function public.recipient_active(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$ select false $$;
revoke execute on function public.recipient_active(uuid) from public,anon,authenticated;

create function public.recipient_feature(p_user uuid,p_id text) returns boolean
language sql stable security definer set search_path='' as $$
 select case
 when p_id in ('leaderboards','badges','tracker','safety','live_location','download','lock_screen',
   'basic_alerts','privacy','delete_account','basic_voice','daily_steps','step_goal','step_history','featured') then true
 when not coalesce((public.premium_status()->>'enabled')::boolean,false) then true
 when exists(select 1 from public.app_settings where key='premium.features.'||p_id and value='"free"'::jsonb) then true
 else p_user is not null and public.recipient_active(p_user) end
$$;
revoke execute on function public.recipient_feature(uuid,text) from public,anon,authenticated;

create or replace function public.feature_open(p_id text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.recipient_feature(auth.uid(),p_id)
$$;

create or replace function public.has_feature(p_feature text) returns boolean
language sql stable security definer set search_path='' as $$
 select (p_feature in ('leaderboards','badges','tracker','safety','live_location','download','lock_screen',
 'basic_alerts','privacy','delete_account','basic_voice','daily_steps','step_goal','step_history')
 or exists(select 1 from public.app_settings where key='premium.features.'||p_feature))
 and public.feature_open(p_feature)
$$;

create or replace function public.smart_matches(p_event uuid,p_deadline boolean) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
 select * into e from public.events where id=p_event and status='published' and starts_at>now();
 if not found or e.registration_closes_at<=now() then return; end if;
 insert into public.notifications(user_id,kind,title,body,data)
 select n.user_id,'smart_race',case when p_deadline then 'Registration closes soon' else 'New race in your area' end,
 e.name || case when p_deadline then ' · ' || to_char(e.registration_closes_at at time zone 'America/Port_of_Spain','DD Mon HH24:MI') || ' TT' else '' end,
 jsonb_build_object('event_id',e.id,'deadline',p_deadline)
 from public.notification_settings n join public.user_preferences p using(user_id)
 where public.recipient_feature(n.user_id,'smart_alerts')
 and (case when p_deadline then n.smart_deadlines else n.smart_races end)
 and e.region_id=any(p.region_ids)
 and exists(select 1 from public.event_distances d cross join unnest(p.distance_km) k
   where d.event_id=e.id and ((k=0 and d.distance_km<5) or (k>0 and abs(d.distance_km-k)<=0.5)));
end $$;

create or replace function public.send_deadlines() returns void language plpgsql security definer set search_path='' as $$
declare event_id uuid;
begin
 for event_id in update public.events set deadline_sent_for=registration_closes_at
   where status='published' and registration_closes_at>now() and registration_closes_at<=starts_at
   and registration_closes_at<=now()+make_interval(hours=>public.setting_int('smart.deadline_hours',48))
   and deadline_sent_for is distinct from registration_closes_at returning id
 loop perform public.smart_matches(event_id,true); end loop;
end $$;

-- Featured is a separate business product. No settings or subscription can activate fees.
-- Preserve existing order history in the audit trigger. Reject unexpected paid data for manual review.
alter table public.featured_orders add constraint pilot_zero_amount check(amount=0) not valid;

create or replace function public.event_tools(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 return jsonb_build_object(
 'deadline',(select registration_closes_at from public.events where id=p_event),
 'stats',case when public.feature_open('organiser_analytics') then jsonb_build_object(
   'going',(select coalesce(sum(adults),0) from public.rsvps where event_id=p_event and status='going'),
   'maybe',(select coalesce(sum(adults),0) from public.rsvps where event_id=p_event and status='maybe'),
   'attended',(select count(*) from public.check_ins where event_id=p_event),
   'results',(select count(*) from public.race_activity() where event_id=p_event)) end,
 'price',null::numeric,'instructions',null::text,
 'renewable',exists(select 1 from public.events where id=p_event and status='published'
    and starts_at>now() and (featured_until is null or featured_until<=now())),
 'order',(select to_jsonb(o) from public.featured_orders o where o.event_id=p_event));
end $$;

create or replace function public.change_event_tool(p_event uuid,p_action text,p_deadline timestamptz default null) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
 select * into strict e from public.events where id=p_event for update;
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 if p_action='deadline' then
   if p_deadline is not null and (p_deadline<=now() or p_deadline>e.starts_at) then raise exception 'Invalid closing date'; end if;
   update public.events set registration_closes_at=p_deadline where id=p_event;
   return;
 end if;
 if exists(select 1 from public.featured_orders where event_id=p_event and amount<>0)
 then raise exception 'Manual reconciliation required' using errcode='42501'; end if;
 if p_action='cancel' then
   update public.featured_orders set state='cancelled' where event_id=p_event and state in ('requested','live');
   if not found then raise exception 'No active request' using errcode='22023'; end if;
   update public.events set featured_until=null where id=p_event;
 elsif e.status<>'published' or e.starts_at<=now() then raise exception 'Check event status' using errcode='22023';
 elsif p_action='request' then
   if e.featured_until>now() then raise exception 'Placement active' using errcode='22023'; end if;
   insert into public.featured_orders(event_id,amount,state) values(p_event,0,'requested')
   on conflict(event_id) do update set reference=gen_random_uuid(),state='requested'
   where featured_orders.amount=0 and featured_orders.state in ('cancelled','live');
   if not found then raise exception 'Already requested' using errcode='22023'; end if;
 elsif p_action='approve' and public.is_admin() then
   update public.featured_orders set state='live' where event_id=p_event and state='requested' and amount=0;
   if not found then raise exception 'Check the request' using errcode='22023'; end if;
   update public.events set featured_until=least(starts_at,now()+make_interval(days=>public.setting_int('featured.duration_days',7))) where id=p_event;
 else raise exception 'Action unavailable' using errcode='42501'; end if;
end $$;
