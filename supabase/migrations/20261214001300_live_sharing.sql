-- One current fix per sharing runner. The link alone is never sufficient.
insert into public.app_settings(key,value,is_public,description) values
 ('live.max_minutes','240',true,'Maximum minutes for each live position link'),
 ('live.stale_seconds','45',true,'Close a live link when the phone stops reporting'),
 ('live.interval_seconds','12',true,'Time between live fixes'),
 ('live.max_contacts','5',true,'Maximum approved followers for one live link');
create table public.live_positions(
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 id uuid unique not null default gen_random_uuid(), recipients uuid[] not null,
 expires_at timestamptz not null, fresh_until timestamptz not null,
 lat double precision check(lat between -90 and 90), lng double precision check(lng between -180 and 180),
 fixed_at timestamptz
);
alter table public.live_positions enable row level security;
revoke all on public.live_positions from public,anon,authenticated;
-- No direct table privileges or policies. Every operation goes through an authenticated check.
create function public.open_live(p_contacts uuid[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.live_positions;
begin
 if auth.uid() is null or coalesce(cardinality(p_contacts),0) not between 1 and public.setting_int('live.max_contacts',5)
 or (select count(*) from public.follows f where f.followee_id=auth.uid() and f.status='accepted'
   and f.follower_id=any(p_contacts) and not public.is_blocked_between(f.follower_id,auth.uid())) <> cardinality(p_contacts)
 then raise exception 'Choose approved followers' using errcode='42501'; end if;
 insert into public.live_positions(owner_id,recipients,expires_at,fresh_until)
 values(auth.uid(), p_contacts,now()+make_interval(mins=>public.setting_int('live.max_minutes',240)),
 now()+make_interval(secs=>public.setting_int('live.stale_seconds',45)))
 on conflict(owner_id) do update set id=excluded.id, recipients=excluded.recipients, expires_at=excluded.expires_at,
 fresh_until=excluded.fresh_until,lat=null,lng=null,fixed_at=null returning * into s;
 return jsonb_build_object('id',s.id,'expires',s.expires_at);
end $$;

create function public.live_fix(p_id uuid,p_lat double precision,p_lng double precision,p_at timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare ttl interval:=make_interval(secs=>public.setting_int('live.stale_seconds',45));
begin
 update public.live_positions set lat=p_lat,lng=p_lng,fixed_at=p_at,fresh_until=least(now(),p_at)+ttl
 where id=p_id and owner_id=auth.uid() and now()<least(expires_at,fresh_until)
 and p_lat is not null and p_lng is not null and p_at>now()-ttl and p_at<=now()+interval '5 seconds'
 and (fixed_at is null or p_at>fixed_at);
 return found;
end $$;

create function public.read_live(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('lat',s.lat,'lng',s.lng,'at',s.fixed_at,
 'remaining',extract(epoch from least(s.expires_at,s.fresh_until)-now()))
 from public.live_positions s join public.follows f on f.followee_id=s.owner_id and f.follower_id=auth.uid()
 where s.id=p_id and f.status='accepted' and auth.uid()=any(s.recipients)
 and not public.is_blocked_between(auth.uid(),s.owner_id) and now()<least(s.expires_at,s.fresh_until)
$$;

create function public.close_live(p_id uuid) returns void
language sql security definer set search_path='' as $$
 delete from public.live_positions where owner_id=auth.uid() and id=p_id
$$;
revoke execute on function public.open_live(uuid[]),public.live_fix(uuid,double precision,double precision,timestamptz),
 public.read_live(uuid),public.close_live(uuid) from public,anon;
grant execute on function public.open_live(uuid[]),public.live_fix(uuid,double precision,double precision,timestamptz),
 public.read_live(uuid),public.close_live(uuid) to authenticated;
select cron.schedule('expire-live-positions','* * * * *',
 $$delete from public.live_positions where least(expires_at,fresh_until)<=now()$$);

-- Removing or blocking a follower revokes their access even if they follow again later.
create function public.revoke_live_recipient() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from public.live_positions where owner_id=old.followee_id and recipients=array[old.follower_id];
 update public.live_positions set recipients=array_remove(recipients,old.follower_id)
 where owner_id=old.followee_id and old.follower_id=any(recipients);
 return old;
end $$;
revoke execute on function public.revoke_live_recipient() from public,anon,authenticated;
create trigger revoke_live_recipient after delete or update of status on public.follows
 for each row when (old.status='accepted') execute function public.revoke_live_recipient();
