/** PC-5: Sign out with the real Supabase client on a phone whose secure store refuses to be read. */
import { act, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { supabase } from '@/lib/supabase';
import { SessionProvider, useSession } from '@/state/session';

const mockStore = new Map<string, string>();
let mockRefuse = false;
let mockDeleteFails = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => { if (mockRefuse) throw new Error('keystore'); return mockStore.get(k) ?? null; },
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => { if (mockDeleteFails) throw new Error('keystore'); mockStore.delete(k); },
}));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('@/lib/http', () => ({ timedFetch: async () => new Response('null', { status: 200, headers: { 'content-type': 'application/json' } }) }));
jest.mock('@/lib/config', () => ({ config: { supabaseUrl: 'http://localhost', supabaseAnonKey: 'anon' } }));
jest.mock('@/lib/push', () => ({ disablePushForThisPhone: async () => undefined, retryPendingUnregister: async () => undefined }));
jest.mock('@/lib/socialSignIn', () => ({ forgetGoogleAccount: async () => undefined }));
jest.mock('@/lib/tracker', () => ({ endRecordingForSignOut: async () => undefined }));

let signOut: () => Promise<void>;
function Probe() {
  const s = useSession();
  useEffect(() => { signOut = s.signOut; });
  return <Text testID="who">{`${s.status} ${s.session?.user.id ?? 'nobody'}`}</Text>;
}
const token = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
const flush = () => act(async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); });
async function signedIn() {
  mockRefuse = false; mockDeleteFails = false;
  mockStore.clear();
  mockStore.set('sb-localhost-auth-token.a.0', JSON.stringify({
    access_token: `${token({ alg: 'HS256', typ: 'JWT' })}.${token({ exp: 4102444800, sub: 'u1' })}.c2ln`, refresh_token: 'first', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800,
    user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }));
  mockStore.set('sb-localhost-auth-token.n', 'a:1');
  render(<SessionProvider><Probe /></SessionProvider>);
  await flush();
  expect(screen.getByTestId('who')).toHaveTextContent(/u1$/);
}
const saved = () => [...mockStore.keys()].filter((k) => k.startsWith('sb-'));
afterAll(() => supabase.auth.stopAutoRefresh());

it('the saved sign-in goes, RunLime shows signed out, and it stays so after reopening', async () => {
  await signedIn();
  mockRefuse = true;
  await act(async () => { await signOut().catch(() => undefined); });
  await flush();
  expect(saved()).toEqual([]);
  expect(screen.getByTestId('who')).toHaveTextContent('signedOut nobody');
  mockRefuse = false;
  expect((await supabase.auth.getSession()).data.session).toBeNull();
});
it('when it could not be deleted, RunLime does not say it is signed out', async () => {
  await signedIn();
  mockRefuse = true; mockDeleteFails = true;
  await act(async () => { await expect(signOut()).rejects.toThrow(); });
  await flush();
  expect(saved()).not.toEqual([]);
  expect(screen.getByTestId('who')).toHaveTextContent(/u1$/);
});
