/** FA-05, IR-10, T-2, T-3: stopping live sharing stops at once, and the link is really closed, or the runner is told. */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import { Share, Text } from 'react-native';

const mockRun: Record<string, unknown> = {};
const mockKept: Record<string, unknown> = {};
let mockUser: string | null = 'runner';
let mockSignedIn: string | null = 'runner';
jest.mock('@/lib/runDb', () => ({
  getState: (k: string) => mockRun[k] ?? null, setState: (k: string, v: unknown) => { mockRun[k] = v; }, runOwner: () => mockSignedIn,
  getKept: (k: string) => mockKept[k] ?? null, setKept: (k: string, v: unknown) => { mockKept[k] = v; },
}));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: mockUser ? { user: { id: mockUser } } : null } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('@/lib/config', () => ({ config: { webUrl: 'https://runlime.example' } }));
let mockArm: () => Promise<boolean> = async () => true;
const mockDisarm = jest.fn(async () => undefined);
jest.mock('@/lib/liveAlerts', () => ({ ...jest.requireActual('@/lib/liveAlerts'), liveAlert: jest.fn(async () => undefined), armNoSignal: () => mockArm(), disarmNoSignal: () => mockDisarm() }));
let mockPeople: { followers: unknown[]; requests: unknown[] } = { followers: [], requests: [] };
jest.mock('@/lib/social', () => ({ fetchConnections: async () => mockPeople }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

/* eslint-disable import/first */
import { LiveSharing } from '@/components/LiveSharing';
import { SharingNotice, useCloseLinks } from '@/components/SharingNotice';
import { beginSharing, closingNotice, currentShare, dismissClosed, RETRY_CLOSE_MS, retryClosing, sendPosition, stopSharing } from '@/lib/livePosition';

const id = 'd62a53f8-1e52-4676-9673-c68f4f023c16';
let clock = 0;
let online = true;
/** The server: like the real one, it ignores a close from any other account without an error. */
let open: { id: string; owner: string } | null = null;
let expires = 0;
const fixAt = (t: number) => ({ timestamp: t, coords: { latitude: 10.5, longitude: -61.4 } });
const sent = (fn: string) => mockRpc.mock.calls.filter((c) => c[0] === fn).length;
beforeEach(async () => {
  clock = Date.parse('2026-12-23T10:00:00Z');
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  for (const o of [mockRun, mockKept]) for (const k of Object.keys(o)) delete o[k];
  jest.clearAllMocks();
  mockUser = mockSignedIn = 'runner';
  mockArm = async () => true;
  mockPeople = { followers: [], requests: [] };
  online = true;
  expires = clock + 4 * 3600_000;
  mockRpc.mockImplementation(async (fn: string, a: { p_id?: string }) => {
    if (!online) return { data: null, error: { message: 'offline' } };
    if (fn === 'open_live') return void (open = { id, owner: mockUser! }), { data: { id, expires: new Date(expires).toISOString() }, error: null };
    if (fn === 'close_live' && open?.id === a.p_id && open?.owner === mockUser) open = null;
    return { data: fn === 'live_fix' ? !!open : null, error: null };
  });
  mockRun.active = { id: 'run' };
  await beginSharing('run', ['friend'], ['Sam']);
});
afterEach(() => jest.restoreAllMocks());
const endRun = () => { for (const k of Object.keys(mockRun)) delete mockRun[k]; }; // clearActive empties run_state

it('stopped without a connection: sending ends at once, the link is still listed after the run ends, and is closed later', async () => {
  online = false;
  expect(await stopSharing()).toBe(false);
  expect(currentShare()).toBeNull();
  endRun();
  expect(closingNotice()).toEqual({ state: 'waiting', until: expires });
  expect(open).not.toBeNull();
  online = true;
  await retryClosing();
  expect(open).toBeNull();
  expect(closingNotice()).toEqual({ state: 'closed' });
  dismissClosed();
  expect(closingNotice()).toBeNull();
});

it('while a run is still recording, the next positions finish the closing and are never sent', async () => {
  online = false;
  await stopSharing();
  online = true;
  clock += RETRY_CLOSE_MS;
  mockRpc.mockClear();
  await sendPosition('run', fixAt(clock));
  await waitFor(() => expect(open).toBeNull());
  expect(sent('live_fix')).toBe(0);
});

it('signed out before it could close: another account never "closes" it or hears about it; the right account does', async () => {
  online = false;
  await stopSharing();
  online = true;
  mockUser = mockSignedIn = 'other';
  await retryClosing();
  expect(open).not.toBeNull();
  expect(closingNotice()).toBeNull();
  mockUser = mockSignedIn = 'runner';
  expect(closingNotice()?.state).toBe('waiting');
  await retryClosing();
  expect(open).toBeNull();
  expect(closingNotice()?.state).toBe('closed');
});

it('past the link’s own end nothing more is needed: the server shows nothing after it', async () => {
  online = false;
  await stopSharing();
  clock = expires;
  await retryClosing();
  expect(closingNotice()?.state).toBe('closed');
});

it('IR-10: a send that was waiting when sharing stopped never brings the share back', async () => {
  clock += 3 * 60_000; // long enough that the send first books a "no signal" warning
  mockRun.share = { ...currentShare()!, armed: false };
  const sending = sendPosition('run', fixAt(clock));
  const stopping = stopSharing();
  await Promise.all([sending, stopping]);
  expect(currentShare()).toBeNull();
  expect(sent('live_fix')).toBe(0);
  expect(open).toBeNull();
});

it('stopped while the "no signal" warning is being booked: the warning is taken back', async () => {
  clock += 15_000;
  let booked!: (v: boolean) => void;
  mockArm = () => new Promise((r) => (booked = r));
  const sending = sendPosition('run', fixAt(clock));
  await waitFor(() => expect(booked).toBeTruthy());
  await stopSharing();
  mockDisarm.mockClear();
  booked(true);
  await sending;
  expect(mockDisarm).toHaveBeenCalled();
  expect(currentShare()).toBeNull();
});

it('a new share replaces the old link on the server, so nothing old is left to close', async () => {
  online = false;
  await stopSharing();
  online = true;
  await beginSharing('run', ['friend']);
  expect(closingNotice()).toBeNull();
  await retryClosing();
  expect(currentShare()?.id).toBe(id);
  expect(open).not.toBeNull();
});

it('T-2: closing, not closed yet, closed: a lasting notice on any screen, until OK', async () => {
  function AnyScreen() {
    useCloseLinks('runner');
    return <><Text>Home</Text><SharingNotice /></>;
  }
  online = false;
  await stopSharing();
  endRun();
  let answer!: (r: unknown) => void;
  mockRpc.mockImplementation(() => new Promise((r) => (answer = r)));
  const { unmount } = render(<AnyScreen />);
  expect(await screen.findByText(/Closing the link…$/)).toBeTruthy();
  await waitFor(() => expect(answer).toBeTruthy());
  await act(async () => answer({ data: null, error: { message: 'offline' } }));
  expect(screen.getByText(/link is not closed yet\. Trying again\..*can still see your last position, until .* at the latest/)).toBeTruthy();
  unmount();
  mockRpc.mockResolvedValue({ data: null, error: null });
  render(<AnyScreen />); // opened again: tried again by itself
  expect(await screen.findByText(/^Live sharing is closed\./)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'OK' }));
  expect(screen.queryByTestId('sharing-closed')).toBeNull();
});

describe('T-2: the share step', () => {
  const openStep = async () => {
    await stopSharing();
    dismissClosed();
    render(<LiveSharing run="run" />);
    fireEvent.press(screen.getByRole('button', { name: 'Share live position' }));
    expect(await screen.findByText('Sharing has NOT started. Nobody can see your position.')).toBeTruthy();
  };
  it('no followers and no requests: says how to get one, with no dead Start button', async () => {
    await openStep();
    expect(screen.getByText(/You have no followers yet, and no requests waiting.*press Follow; then approve the request/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start sharing and send link' })).toBeNull();
  });
  it('a request waiting: says so, and opens the requests', async () => {
    mockPeople = { followers: [], requests: [{ id: 'x', display_name: 'X' }] };
    await openStep();
    expect(screen.getByText(/1 request is waiting: approve it/)).toBeTruthy();
    fireEvent.press(screen.getByText('See the request'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/people', params: { tab: 'requests' } });
  });
  it('followers: choose, start, and it names who can see', async () => {
    mockPeople = { followers: [{ id: 'f1', display_name: 'Sam' }], requests: [] };
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await openStep();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Sam' }));
    fireEvent.press(screen.getByRole('button', { name: 'Start sharing and send link' }));
    expect(await screen.findByText(/^Live position sharing is on · Sam$/)).toBeTruthy();
    expect(screen.queryByTestId('share-step')).toBeNull();
  });
});

it('T-3: on the live run screen, Pause and Stop come before the share step', () => {
  const run = fs.readFileSync(path.resolve(__dirname, '../app/(app)/run.tsx'), 'utf8');
  expect(run.indexOf('label="Pause"')).toBeGreaterThan(0);
  expect(run.indexOf('<LiveSharing')).toBeGreaterThan(run.indexOf('label="Stop"'));
});
