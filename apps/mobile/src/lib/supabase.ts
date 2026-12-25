import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { RemovedUnread, createChunkedStorage } from './chunkedSecureStore';
import { config } from './config';
import { timedFetch } from './http';

const storage = createChunkedStorage(SecureStore);

export const supabase = createClient(config.supabaseUrl || 'http://localhost', config.supabaseAnonKey || 'missing', {
  // §3.5: XHR-based fetch with a time limit per request (see http.ts).
  global: { fetch: timedFetch },
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** PC-5: the client reads the saved sign-in before it signs out, and gives up when the phone refuses that read. This removes
 *  it without reading. Rejects only when it could not be deleted. */
export async function removeSignIn() {
  const { storageKey } = supabase.auth as unknown as { storageKey: string };
  await storage.removeItem(storageKey).catch((e: unknown) => {
    if (!(e instanceof RemovedUnread)) throw e;
  });
}

// Refresh tokens only while the app is in the foreground (Supabase guidance for React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
