import { coachMonday, dateOf, type CoachSource } from '@runlime/shared/training';
import { supabase } from './supabase';

// Only after a one-preview choice. Never query the inherited unowned local outbox.
export async function coachSource(owner:string,now:string,signal:AbortSignal):Promise<CoachSource> {
  const current = async () => (await supabase.auth.getSession()).data.session?.user.id === owner;
  const missing = { owner,complete:false,rows:[] };
  if (!owner || !await current() || signal.aborted) return missing;
  const {data,count,error} = await supabase.from('runs')
    .select('id,user_id,activity_type,started_at,ended_at,moving_seconds,elapsed_seconds,speed_status',{count:'exact'})
    .eq('user_id',owner).gte('started_at',dateOf(coachMonday(now)-7)+'T04:00:00Z')
    .lte('started_at',now).limit(500).abortSignal(signal);
  if (error || !data || count!==data.length || !await current() || signal.aborted) return missing;
  return { owner,complete:true,rows:data };
}
