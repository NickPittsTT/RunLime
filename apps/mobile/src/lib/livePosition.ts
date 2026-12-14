import { z } from 'zod';
import { getState, setState } from './runDb';
import { supabase } from './supabase';
import { readPublicSetting } from './settings';

export interface Sharing { id: string; run: string; expires: number; interval: number; sent: number; until: number; ttl: number }
export const currentShare = () => getState<Sharing>('share');
export async function beginSharing(run: string, ids: string[]) {
  const [gap, ttl] = await Promise.all([readPublicSetting('live.interval_seconds',12), readPublicSetting('live.stale_seconds',45)]);
  const { data, error } = await supabase.rpc('open_live', { p_contacts: ids });
  if (error) throw error;
  const { id, expires } = z.object({ id:z.uuid(), expires:z.iso.datetime({ offset:true }) }).parse(data);
  if (getState<{ id:string; stopRequestedAt?:number }>('active')?.id !== run || getState<{stopRequestedAt?:number}>('active')?.stopRequestedAt) {
    await supabase.rpc('close_live', { p_id:id });
    return;
  }
  const duration = Number(ttl) * 1000;
  setState('share', { run,id,expires:Date.parse(expires),interval:Number(gap)*1000,sent:0,until:Date.now()+duration,ttl:duration } satisfies Sharing);
  return id;
}
export function stopSharing() {
  const s = currentShare();
  if (!s?.id || !s.run) return;
  setState('share', null);
  void supabase.rpc('close_live', { p_id:s.id }).then(() => undefined, () => undefined);
}
export async function sendPosition(run: string, fix: { timestamp:number; coords:{ latitude:number; longitude:number } }) {
  const s = currentShare();
  if (!s || s.run !== run || fix.timestamp - s.sent < s.interval) return;
  if (Date.now() >= Math.min(s.until,s.expires)) return stopSharing();
  setState('share',{ ...s,sent:fix.timestamp });
  const { data,error } = await supabase.rpc('live_fix',{ p_id:s.id, p_lat:fix.coords.latitude, p_lng:fix.coords.longitude, p_at:new Date(fix.timestamp).toISOString() });
  const latest = currentShare();
  if (latest?.id !== s.id || latest.sent !== fix.timestamp) return;
  if (!error && data === true) setState('share',{ ...latest,until:fix.timestamp+s.ttl });
  else if (!error) stopSharing();
}
