-- MR7-01 (Main Reviewer, Phase 7 review Part 1; owner messages 2026-12-21-04 and -05): a gap in fixes no longer ends
-- live sharing. Before, any 45-second gap (dead spot, phone in a pocket, the OS pausing the app) closed the link for the
-- rest of the run, and followers then saw nothing, not even the last known position.
-- Now: the link stays open until expires_at or the runner stops; a gap only makes it "stale"; new fixes are accepted
-- after a gap (owner only, still time-checked); followers read the last known position with its time and whether it is
-- stale. RLS and grants are unchanged (no direct table access). Codex's migration 20261214001300 is not edited.

update public.app_settings
   set description = 'Seconds without a fix after which a live link is shown as stale (it stays open)'
 where key = 'live.stale_seconds';

-- Accepts a fix while the link is open (until expires_at), also after a gap. Fixes must be recent (within the stale
-- window), not from the future, and newer than the last one. fresh_until still records when the share goes stale.
create or replace function public.live_fix(p_id uuid,p_lat double precision,p_lng double precision,p_at timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare ttl interval:=make_interval(secs=>public.setting_int('live.stale_seconds',45));
begin
 update public.live_positions set lat=p_lat,lng=p_lng,fixed_at=p_at,fresh_until=least(now(),p_at)+ttl
 where id=p_id and owner_id=auth.uid() and now()<expires_at
 and p_lat is not null and p_lng is not null and p_at>now()-ttl and p_at<=now()+interval '5 seconds'
 and (fixed_at is null or p_at>fixed_at);
 return found;
end $$;

-- Followers chosen by the runner read the last known position (null coordinates before the first fix), its time,
-- whether it is stale, and the seconds left on the link. Same follower, block and recipient checks as before.
create or replace function public.read_live(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('lat',s.lat,'lng',s.lng,'at',s.fixed_at,
 'stale',now()>=s.fresh_until,
 'remaining',extract(epoch from s.expires_at-now()))
 from public.live_positions s join public.follows f on f.followee_id=s.owner_id and f.follower_id=auth.uid()
 where s.id=p_id and f.status='accepted' and auth.uid()=any(s.recipients)
 and not public.is_blocked_between(auth.uid(),s.owner_id) and now()<s.expires_at
$$;

revoke execute on function public.live_fix(uuid,double precision,double precision,timestamptz),public.read_live(uuid) from public,anon;
grant execute on function public.live_fix(uuid,double precision,double precision,timestamptz),public.read_live(uuid) to authenticated;

-- The purge now removes links only at expiry (or when the runner closes them), not after a gap.
select cron.schedule('expire-live-positions','* * * * *',
 $$delete from public.live_positions where expires_at<=now()$$);
