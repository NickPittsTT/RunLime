import { coachMonday, dateOf, type CoachSource } from '@runlime/shared/training';
import { supabase } from './supabase';

// No production provider. A count from PostgREST cannot establish coverage of
// the device outboxes. Review fixtures model an independent account revision.
export interface ReviewCoverage {
  snapshot(): {
    owner:string;
    revision:number;
    race:'clear'|'active'|'unknown';
    history:'verified'|'pending'|'unknown';
    from:string;
    through:string;
  };
  subscribe(invalidate:()=>void):()=>void;
}

export function available(coverage:ReviewCoverage|undefined,owner:string,now:string,revision:number) {
  const state=coverage?.snapshot();
  return !!state && state.owner===owner && state.revision===revision &&
    state.race==='clear' && state.history==='verified' &&
    Date.parse(state.from)<=Date.parse(dateOf(coachMonday(now)-7)+'T04:00:00Z') &&
    Date.parse(state.through)>=Date.parse(now);
}

// Only after a one-preview choice. Never query the inherited unowned local outbox.
export async function coachSource(owner:string,now:string,signal:AbortSignal,coverage?:ReviewCoverage):Promise<CoachSource> {
  const revision=coverage?.snapshot().revision;
  const current = async () => (await supabase.auth.getSession()).data.session?.user.id === owner;
  const missing = { owner,complete:false,rows:[] };
  const valid = () => !signal.aborted && revision!==undefined && available(coverage,owner,now,revision);
  if (!owner || !valid() || !await current() || !valid()) return missing;
  const {data,count,error} = await supabase.from('runs')
    .select('id,user_id,activity_type,started_at,ended_at,moving_seconds,elapsed_seconds,speed_status',{count:'exact'})
    .eq('user_id',owner).gte('started_at',dateOf(coachMonday(now)-7)+'T04:00:00Z')
    .lte('started_at',now).limit(500).abortSignal(signal);
  if (error || !data || count!==data.length || !await current() || !valid()) return missing;
  return { owner,complete:true,rows:data };
}
