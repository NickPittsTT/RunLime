import { config } from './config';
import { timedFetch } from './http';
import { supabase } from './supabase';

/** Calls an Edge Function as the signed-in user. */
export async function callFunction(name: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not signed in');
  // Same time-limited fetch as the Supabase client (§3.5).
  return timedFetch(`${config.supabaseUrl}/functions/v1/${name}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  });
}
