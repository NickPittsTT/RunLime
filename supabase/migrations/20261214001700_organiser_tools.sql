-- Only the web portal presents transfer instructions. No billing or card processing.
insert into public.app_settings(key,value,is_public,description) values
 ('featured.transfer_instructions','""',false,'Approved bank transfer instructions for verified organisers. Empty disables paid requests.'),
 ('featured.duration_days','7',true,'Maximum days of Featured placement');

create table public.featured_orders(
 event_id uuid primary key references public.events(id) on delete cascade,
 reference uuid not null unique default gen_random_uuid(),
 amount numeric(10,2) not null check(amount>=0),
 state text not null check(state in ('requested','live','cancelled','refund_due','refunded')),
 refund numeric(10,2) not null default 0 check(refund between 0 and amount)
);
alter table public.featured_orders enable row level security;
revoke all on public.featured_orders from public,anon,authenticated;
create trigger audit_featured after insert or update or delete on public.featured_orders
 for each row execute function audit.capture('event_id','event_id,state,amount,refund','');

create function public.event_tools(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare paid boolean:=not public.feature_open('featured');
begin
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 return jsonb_build_object(
 'deadline',(select registration_closes_at from public.events where id=p_event),
 'stats',case when public.feature_open('organiser_analytics') then jsonb_build_object(
   'going',(select coalesce(sum(adults),0) from public.rsvps where event_id=p_event and status='going'),
   'maybe',(select coalesce(sum(adults),0) from public.rsvps where event_id=p_event and status='maybe'),
   'attended',(select count(*) from public.check_ins where event_id=p_event),
   'results',(select count(*) from public.race_activity() where event_id=p_event)) end,
 'price',case when paid then public.setting_num('pricing.organiser_featured_ttd',400) end,
 'instructions',case when paid then (select value from public.app_settings where key='featured.transfer_instructions') end,
 'order',(select to_jsonb(o) from public.featured_orders o where o.event_id=p_event));
end $$;

create function public.change_event_tool(p_event uuid,p_action text,p_deadline timestamptz default null) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events; price numeric:=0;
begin
 if auth.uid() is null or not public.can_edit_event(p_event) then raise exception 'Event team only' using errcode='42501'; end if;
 select * into strict e from public.events where id=p_event for update;
 if p_action='deadline' then
   if p_deadline is not null and (p_deadline<=now() or p_deadline>e.starts_at) then raise exception 'Invalid closing date'; end if;
   update public.events set registration_closes_at=p_deadline where id=p_event;
 elsif p_action='request' and e.status='published' and e.starts_at>now() then
   if not public.feature_open('featured') then
     if coalesce((select btrim(value #>> '{}') from public.app_settings where key='featured.transfer_instructions'),'')='' then
       raise exception 'Transfers not configured'; end if;
     price:=public.setting_num('pricing.organiser_featured_ttd',400);
   end if;
   insert into public.featured_orders(event_id,amount,state) values(p_event,price,'requested');
 elsif not public.is_admin() then raise exception 'Admin approval required' using errcode='42501';
 elsif p_action='approve' and e.status='published' and e.starts_at>now() then
   update public.featured_orders set state='live' where event_id=p_event and state='requested' and amount=0;
   if not found then raise exception 'Check the request'; end if;
   update public.events set featured_until=least(starts_at,now()+make_interval(days=>public.setting_int('featured.duration_days',7))) where id=p_event;
 elsif p_action='transfer_received' and e.status='published' and e.starts_at>now() then
   update public.featured_orders set state='live' where event_id=p_event and state='requested' and amount>0;
   if not found then raise exception 'Check the request'; end if;
   update public.events set featured_until=least(starts_at,now()+make_interval(days=>public.setting_int('featured.duration_days',7))) where id=p_event;
 elsif p_action='refund_sent' then
   update public.featured_orders set state='refunded' where event_id=p_event and state='refund_due';
   if not found then raise exception 'No refund due'; end if;
 else raise exception 'Check event status'; end if;
end $$;
revoke execute on function public.event_tools(uuid),public.change_event_tool(uuid,text,timestamptz) from public,anon;
grant execute on function public.event_tools(uuid),public.change_event_tool(uuid,text,timestamptz) to authenticated;

create function public.end_featured() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('cancelled','rejected','unpublished') then
   new.featured_until:=null;
   update public.featured_orders set
   state=case when amount>0 and state='live' then 'refund_due' else 'cancelled' end,
   refund=case when state='live' then round(amount * case when new.status='cancelled' and old.published_at is not null
    then public.setting_num('payments.cancel_refund_after_live_percent',100)/100 else 1 end,2) else 0 end
   where event_id=new.id and state in ('live','requested');
 end if;
 return new;
end $$;
revoke execute on function public.end_featured() from public,anon,authenticated;
create trigger end_featured before update of status on public.events for each row execute function public.end_featured();
