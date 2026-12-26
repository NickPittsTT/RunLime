/** B12-3 (owner, 26 Dec 2026): someone who is signed in and has finished setting up can always open RunLime. The real Supabase
 *  client, with a server that answers, is slow, fails or can't be reached. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import NoConnectionScreen from '../app/no-connection';
import { savedSignIn, supabase } from '@/lib/supabase';
import { loadPreferences } from '@/lib/preferences';
import { RETRY_MS, SessionProvider, WAIT_MS, useSession } from '@/state/session';

const mockStore = new Map<string, string>();
let mockDeleteFails: RegExp | null = null;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => { if (mockDeleteFails?.test(k)) throw new Error('keystore'); mockStore.delete(k); },
}));
jest.mock('react-native-url-polyfill/auto', () => ({}));
let mockServer: (url: string, init?: { headers?: unknown }) => Promise<Response>;
jest.mock('@/lib/http', () => ({ timedFetch: (url: string, init?: { headers?: unknown }) => mockServer(String(url), init) }));
jest.mock('@/lib/config', () => ({ config: { supabaseUrl: 'http://localhost', supabaseAnonKey: 'anon' } }));
jest.mock('@/lib/push', () => ({ disablePushForThisPhone: async () => undefined, retryPendingUnregister: async () => undefined }));
jest.mock('@/lib/socialSignIn', () => ({ forgetGoogleAccount: async () => undefined }));
const mockEndRecording = jest.fn(async () => undefined);
jest.mock('@/lib/tracker', () => ({ endRecordingForSignOut: () => mockEndRecording() }));
const mockKept = new Map<string, unknown>();
let mockOwner: string | null = null;
let mockActive: { owner: string } | null = null;
jest.mock('@/lib/runDb', () => ({
  getKept: (k: string) => mockKept.get(k) ?? null,
  setKept: (k: string, v: unknown) => void (v === null ? mockKept.delete(k) : mockKept.set(k, v)),
  setRunOwner: (u: string | null) => { mockOwner = u; },
  runOwner: () => mockOwner,
  getState: () => mockActive,
  signOutRuns: jest.fn(),
}));
const mockSync = jest.fn(async () => undefined);
jest.mock('@/lib/runSync', () => ({ syncRuns: () => mockSync() }));

type S = ReturnType<typeof useSession>;
let now: S;
function Probe() {
  const s = useSession();
  useEffect(() => { now = s; });
  return s.status === 'unreachable' ? <NoConnectionScreen /> : <Text testID="who">{`${s.status} ${s.profile?.display_name ?? 'no profile'}`}</Text>;
}
const who = () => (screen.queryByTestId('no-connection') ? 'unreachable' : String(screen.getByTestId('who').props.children));

// ---------------------------------------------------------------- the server
const token = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
const jwt = (id: string) => `${token({ alg: 'HS256', typ: 'JWT' })}.${token({ sub: id })}.c2ln`;
const signIn = (id: string, seconds = 3600) => ({
  access_token: jwt(id), refresh_token: `r-${id}`, token_type: 'bearer', expires_in: seconds, expires_at: Math.floor(Date.now() / 1000) + seconds,
  user: { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
});
const person = (id: string, name: string) => ({ id, display_name: name, nickname: null, home_region_id: 'pos', account_privacy: 'private', runner_level: null, avatar_path: null, show_attendance_to_clubs: false });
const reply = (body: unknown, status = 200, type = 'application/json') => new Response(type === 'application/json' ? JSON.stringify(body) : String(body), { status, headers: { 'content-type': type } });
let people: Record<string, object>;
let renew: () => Response; // the answer to an expired sign-in
let asked: string[];
const up = async (url: string, init?: { headers?: unknown }): Promise<Response> => {
  asked.push(url);
  if (url.includes('/token')) return renew();
  if (url.includes('/logout')) return new Response(null, { status: 204 });
  if (url.includes('/profiles')) {
    const auth = new Headers(init?.headers as Record<string, string>).get('authorization');
    const row = Object.values(people).find((p) => auth === `Bearer ${jwt((p as { id: string }).id)}`);
    return reply(row ? [row] : []); // a visitor's request is answered too: nobody
  }
  return reply([]);
};
const offline = async (url: string): Promise<Response> => { asked.push(url); throw new TypeError('Network request failed'); };
const broken = async (): Promise<Response> => reply({ message: 'oops' }, 500);
const never = (): Promise<Response> => new Promise(() => undefined);

// ---------------------------------------------------------------- the phone
const pass = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const auth = supabase.auth as unknown as { initializePromise: unknown; lastRefreshFailure: unknown; refreshingDeferred: unknown; initialize: () => Promise<unknown>; _saveSession: (s: object) => Promise<void> };
const close = () => screen.unmount();
/** Opens RunLime from closed: the client starts again and reads the saved sign-in. */
async function open(wait = 0) {
  auth.initializePromise = null; auth.lastRefreshFailure = null; auth.refreshingDeferred = null;
  mockOwner = null;
  void auth.initialize();
  render(<SessionProvider><Probe /></SessionProvider>);
  await pass(wait);
  await pass();
}
const leave = (during: () => void = () => undefined) => act(async () => { void now.signOut(); during(); await jest.advanceTimersByTimeAsync(120_000); });
const kept = (id: string) => [...mockStore.keys()].filter((k) => k.startsWith(`runlime.profile.v1.${id}`));
const signInKeys = () => [...mockStore.keys()].filter((k) => k.startsWith('sb-'));
/** Alice has signed in, opened RunLime once with a connection, and closed it. */
async function aliceWasHere(seconds = 3600) {
  await auth._saveSession(signIn('alice', seconds));
  await open();
  expect(who()).toBe('ready Alice');
  expect(kept('alice')).not.toEqual([]);
  close();
  await pass();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-26T15:00:00Z'));
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockStore.clear(); mockKept.clear();
  mockDeleteFails = null; mockActive = null; mockOwner = null;
  mockSync.mockClear(); mockEndRecording.mockClear();
  people = { alice: person('alice', 'Alice'), bob: person('bob', 'Bob') };
  renew = () => reply(signIn('alice'));
  asked = [];
  mockServer = up;
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });
afterAll(() => supabase.auth.stopAutoRefresh());

describe('opened from closed', () => {
  it.each([['no connection', offline], ['a very slow connection', never], ['a server error', broken]])('%s: RunLime opens at once with the kept profile', async (_, server) => {
    await aliceWasHere();
    mockServer = server;
    await open();
    expect(who()).toBe('ready Alice');
    expect(mockOwner).toBe('alice');
    await pass(60_000);
    expect(who()).toBe('ready Alice');
  });

  it('the connection comes back while RunLime is open: the newest profile and the waiting runs, by themselves', async () => {
    await aliceWasHere();
    mockServer = offline;
    await open();
    await pass(RETRY_MS);
    expect(who()).toBe('ready Alice');
    people.alice = person('alice', 'Alice B');
    mockSync.mockClear();
    mockServer = up;
    await pass(RETRY_MS * 2);
    expect(who()).toBe('ready Alice B');
    expect(mockSync).toHaveBeenCalled();
    close();
    mockServer = offline;
    await open();
    expect(who()).toBe('ready Alice B');
    // Nothing goes on asking once there was an answer.
    mockServer = up;
    await pass(RETRY_MS * 2);
    asked = [];
    await pass(RETRY_MS * 4);
    expect(asked).toEqual([]);
  });

  it.each([['no connection', offline], ['a very slow connection', never], ['a server error', broken]])('nothing kept yet (the update from build 12), %s: RunLime can’t be reached, never the date of birth', async (_, server) => {
    await auth._saveSession(signIn('alice'));
    mockServer = server;
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
    for (const n of ['Ambulance, 811', 'Police, 999', 'Fire, or backup ambulance, 990']) expect(screen.getByRole('button', { name: n })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await pass(WAIT_MS);
    expect(who()).toBe('unreachable');
    expect(screen.getByText('Still no connection to RunLime.')).toBeTruthy();
  });
  it('Try again opens RunLime when there is a connection, and it opens by itself too', async () => {
    await auth._saveSession(signIn('alice'));
    mockServer = offline;
    await open(WAIT_MS);
    mockServer = up;
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await pass();
    expect(who()).toBe('ready Alice');
    close();
    mockStore.forEach((_v, k) => { if (k.startsWith('runlime.profile')) mockStore.delete(k); });
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
    mockServer = up;
    await pass(RETRY_MS * 2);
    expect(who()).toBe('ready Alice');
  });
  it('the answer comes after the screen: RunLime opens', async () => {
    await auth._saveSession(signIn('alice'));
    mockServer = async (url, init) => { await new Promise((r) => setTimeout(r, WAIT_MS + 5_000)); return up(url, init); };
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
    await pass(6_000);
    expect(who()).toBe('ready Alice');
  });
});

describe('Finish setting up only on the server’s own answer (18+ as before)', () => {
  it('no profile: the setup; a kept profile goes, and does not open RunLime afterwards', async () => {
    await aliceWasHere();
    delete people.alice;
    await open();
    expect(who()).toBe('needsProfile no profile');
    await pass();
    expect(kept('alice')).toEqual([]);
    close();
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
  });
  it('an account that never finished setting up can’t get in without a connection', async () => {
    delete people.alice;
    await auth._saveSession(signIn('alice'));
    await open();
    expect(who()).toBe('needsProfile no profile');
    close();
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
  });
  it('a sign-in that could not be renewed: the profile is not asked for as a visitor, whose empty answer means nothing', async () => {
    await auth._saveSession(signIn('alice', -10));
    mockServer = async (url, init) => (url.includes('/token') ? broken() : up(url, init));
    await open(45_000);
    expect(who()).toBe('unreachable');
    expect(asked.filter((u) => u.includes('/profiles'))).toEqual([]);
  });
});

describe('an expired sign-in', () => {
  it.each([
    ['no connection', offline], ['a very slow connection', never], ['a server error', broken],
    ['the login page of a Wi-Fi network', async () => reply('<html>Welcome to the hotel</html>', 403, 'text/html')],
    ['too many requests', async () => reply({ code: 429, error_code: 'over_request_rate_limit', msg: 'slow down' }, 429)],
  ])('%s: not signed out, the person’s own profile', async (_, server) => {
    await aliceWasHere();
    jest.setSystemTime(Date.now() + 5 * 3_600_000);
    mockServer = server;
    await open();
    expect(who()).toBe('ready Alice');
    await pass(120_000);
    expect(who()).toBe('ready Alice');
    expect(signInKeys()).not.toEqual([]);
    expect((await savedSignIn())?.user.id).toBe('alice');
    // Home does not send the person to the first questions either.
    const prefs = loadPreferences();
    await pass(60_000);
    if (server !== never) expect((await prefs).onboarded).toBe(true);
    mockServer = up;
    renew = () => reply(signIn('alice'));
    if (server !== never) { await pass(60_000); expect(who()).toBe('ready Alice'); expect(asked.some((u) => u.includes('/profiles'))).toBe(true); }
  });
  it.each([['gone', 400, 'refresh_token_not_found'], ['blocked', 403, 'user_banned']])('the server says the account is %s: that wins as soon as there is a connection', async (_, status, error_code) => {
    await aliceWasHere();
    jest.setSystemTime(Date.now() + 5 * 3_600_000);
    mockServer = offline;
    await open();
    expect(who()).toBe('ready Alice');
    mockServer = up;
    renew = () => reply({ code: status, error_code, msg: 'no' }, status);
    await pass(60_000);
    expect(who()).toBe('signedOut no profile');
    expect(signInKeys()).toEqual([]);
    expect(kept('alice')).toEqual([]);
    close();
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('signedOut no profile');
  });
});

describe('the kept profile goes', () => {
  it.each([['with a connection', up, 0], ['without one', offline, 0], ['without one, sign-in expired', offline, 5]])('sign-out %s', async (_, server, hours) => {
    await aliceWasHere();
    jest.setSystemTime(Date.now() + hours * 3_600_000);
    mockServer = server;
    await open();
    await leave();
    expect(who()).toBe('signedOut no profile');
    expect(signInKeys()).toEqual([]);
    expect(kept('alice')).toEqual([]);
    close();
    mockServer = up;
    await open(WAIT_MS);
    expect(who()).toBe('signedOut no profile');
  });
  it('an answer that is still on its way at sign-out does not put it back', async () => {
    await aliceWasHere();
    let send: () => void = () => undefined;
    mockServer = async (url, init) => { if (url.includes('/profiles')) await new Promise<void>((r) => { send = r; }); return up(url, init); };
    await open();
    await leave(() => send());
    expect(who()).toBe('signedOut no profile');
    expect(kept('alice')).toEqual([]);
  });
  it('a removal that failed is finished at the next opening, also without a connection', async () => {
    await aliceWasHere();
    await open();
    mockDeleteFails = /runlime\.profile/;
    await leave();
    expect(who()).toBe('signedOut no profile');
    expect(kept('alice')).not.toEqual([]);
    close();
    mockDeleteFails = null;
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('signedOut no profile');
    expect(kept('alice')).toEqual([]);
  });
  it('another account never sees it, with or without a connection', async () => {
    await aliceWasHere();
    await auth._saveSession(signIn('bob')); // another person’s sign-in on this phone, never opened here
    mockServer = offline;
    await open(WAIT_MS);
    expect(who()).toBe('unreachable');
    expect(kept('alice')).toEqual([]);
    mockServer = up;
    await pass(RETRY_MS * 2);
    expect(who()).toBe('ready Bob');
    expect(kept('bob')).not.toEqual([]);
  });
  it('an answer for the account before is ignored', async () => {
    await aliceWasHere();
    mockServer = async (url, init) => (url.includes('/profiles') ? reply([people.bob]) : up(url, init));
    await open();
    expect(who()).toBe('ready Alice');
    expect(kept('bob')).toEqual([]);
  });
});

it('a walk that is still recording goes on when RunLime opens without a connection, also with an expired sign-in', async () => {
  await aliceWasHere();
  mockActive = { owner: 'alice' };
  jest.setSystemTime(Date.now() + 5 * 3_600_000);
  mockServer = offline;
  await open();
  await pass(60_000);
  expect(who()).toBe('ready Alice');
  expect(mockOwner).toBe('alice');
  expect(mockEndRecording).not.toHaveBeenCalled();
});
