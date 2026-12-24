/** Build 11, item 9: the emergency link on the phone (docs/phase-7/EMERGENCY-LINK.md). */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform, Share } from 'react-native';

const mockRun: Record<string, unknown> = {};
const mockKept: Record<string, unknown> = {};
let mockUser: string | null = 'me';
jest.mock('@/lib/runDb', () => ({
  getState: (k: string) => mockRun[k] ?? null, setState: (k: string, v: unknown) => void (mockRun[k] = v), runOwner: () => 'me',
  getKept: (k: string) => mockKept[k] ?? null, setKept: (k: string, v: unknown) => void (mockKept[k] = v),
  activePoints: () => [], lastPoint: () => null, appendPoints: (...a: unknown[]) => mockStore(...a), clearActive: () => void delete mockRun.active, localRuns: () => [], saveRun: jest.fn(), NOT_LINKED: 'none',
}));
const mockStore = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: mockUser ? { user: { id: mockUser } } : null } }) } } }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('@/lib/config', () => ({ config: { webUrl: 'https://runlime.example' } }));
jest.mock('@/lib/planStore', () => ({ linkRun: jest.fn() }));
jest.mock('@/lib/voiceCoach', () => ({ coachOnFixes: jest.fn(), quietCoach: jest.fn(), resetCoach: jest.fn(), sessionCue: jest.fn() }));
jest.mock('@/lib/emergencyContacts', () => ({ contactsOnPhone: async () => [{ name: 'Ana', phone: '868-555-0101' }], fetchContacts: async () => { throw new Error('offline'); } }));
jest.mock('@/lib/social', () => ({ fetchConnections: async () => ({ followers: [], requests: [] }) }));
jest.mock('@/lib/raceDay', () => ({ checkRaceDay: async () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), useLocalSearchParams: () => ({}), useFocusEffect: (f: () => void) => jest.requireActual('react').useEffect(f, [f]) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'run-1' }));
const mockUpdates = { start: jest.fn(async (_task: string, _o: unknown) => undefined), stop: jest.fn(async () => undefined), on: false };
let mockTask: (d: unknown) => Promise<void>;
jest.mock('expo-task-manager', () => ({ defineTask: (_: string, f: typeof mockTask) => void (mockTask = f), isTaskRegisteredAsync: async () => mockUpdates.on }));
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 }, ActivityType: { Fitness: 3 },
  requestForegroundPermissionsAsync: async () => ({ status: 'granted' }), hasServicesEnabledAsync: async () => true, getLastKnownPositionAsync: async () => null,
  watchPositionAsync: async (_: unknown, cb: (l: unknown) => void) => { cb(mockFix(0)); return { remove: jest.fn() }; },
  startLocationUpdatesAsync: async (t: string, o: unknown) => { await mockUpdates.start(t, o); mockUpdates.on = true; },
  stopLocationUpdatesAsync: async () => { await mockUpdates.stop(); mockUpdates.on = false; },
  hasStartedLocationUpdatesAsync: async () => mockUpdates.on,
}));
let mockService = true;
jest.mock('expo-location/build/ExpoLocation', () => ({ __esModule: true, default: { runLimeUpdateNotificationAsync: async () => mockService, runLimeServiceRunningAsync: async () => mockService } }));
const mockBook = jest.fn(async (_: { identifier: string; content: { title: string; body: string }; trigger: { date?: Date } }) => 'x');
const mockUnbook = jest.fn(async (_: string) => undefined);
const mockHide = jest.fn(async (_: string) => undefined);
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 }, AndroidNotificationVisibility: { PUBLIC: 1 }, SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: async () => null, scheduleNotificationAsync: (r: never) => mockBook(r), cancelScheduledNotificationAsync: (i: string) => mockUnbook(i), dismissNotificationAsync: (i: string) => mockHide(i),
}));

/* eslint-disable import/first */
import EmergencyScreen from '../app/(app)/emergency';
import { SharingNotice, useCloseLinks } from '@/components/SharingNotice';
import { keepLink, linkNotice, linkOn, QUIET_MS, retryLinkClosing, SEND_EVERY_MS, startLink, stopLink, tidyLink } from '@/lib/emergencyLink';
import { sendPosition } from '@/lib/livePosition';
import { bringBackService, checkRunOnLaunch, resetLaunchCheck, startRun, stopRun } from '@/lib/tracker';

const H = 3600_000;
const T0 = Date.parse('2026-12-23T12:00:00Z');
let clock = T0;
let online = true;
const token = 'ab'.repeat(32);
/** The server: ignores anybody else without an error, like the real one. */
let row: { id: string; lat?: number; street?: string | null; n: number } | null;
const mockFix = (north: number, at = clock) => ({ timestamp: at, coords: { latitude: 10.65 + north / 111_000, longitude: -61.5, accuracy: 10 } });
const gps = async (north = 0, at = clock) => { await act(async () => { await mockTask({ data: { locations: [mockFix(north, at)] } }); await new Promise((r) => setImmediate(r)); }); };
const fixes = () => mockRpc.mock.calls.filter((c) => c[0] === 'emergency_link_fix').map((c) => c[1] as { p_street: string | null; p_age: number; p_lat: number });
const title = () => (mockUpdates.start.mock.lastCall?.[1] as { foregroundService: { notificationTitle: string } } | undefined)?.foregroundService.notificationTitle;
const card = () => mockBook.mock.calls.filter((c) => c[0].identifier === 'runlime-elink-on').length;
let street = 'Maraval Road';
const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
const lookUp = jest.spyOn(globalThis, 'fetch');
beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  clock = T0; online = true; mockUser = 'me'; row = null; street = 'Maraval Road'; mockUpdates.on = false;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  for (const o of [mockRun, mockKept]) for (const k of Object.keys(o)) delete o[k];
  jest.clearAllMocks();
  lookUp.mockImplementation(async () => { if (!online) throw new Error('offline'); return { ok: true, json: async () => ({ display_name: `${street}, Port of Spain` }) } as Response; });
  let n = 0;
  mockRpc.mockImplementation(async (fn: string, a?: { p_id: string; p_lat: number; p_street: string | null }) => {
    if (!online) return { data: null, error: { message: 'offline' } };
    if (fn === 'open_emergency_link') { row = { id: `d62a53f8-1e52-4676-9673-c68f4f023c1${++n}`, n: 0 }; return { data: { id: row.id, token, seconds: 6 * 3600 }, error: null }; }
    if (mockUser !== 'me' || row?.id !== a?.p_id) return { data: false, error: null };
    if (fn === 'emergency_link_fix') { row!.lat = a!.p_lat; row!.street = a!.p_street ?? row!.street; row!.n++; return { data: true, error: null }; }
    if (fn === 'close_emergency_link') row = null;
    return { data: null, error: null };
  });
});

describe('start and send', () => {
  it('one tap makes the link and opens a message to send; the app sends nothing itself; contacts get the link too', async () => {
    render(<EmergencyScreen />);
    await screen.findByText('Near Maraval Road, Port of Spain');
    expect(screen.getByText(/Anyone who has the link can see where you are in a web browser/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled(); // opening the screen starts nothing
    fireEvent.press(screen.getByText('Start an emergency link'));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const text = (share.mock.lastCall![0] as { message: string }).message;
    expect(text).toMatch(/^Emergency\. I am near Maraval Road/);
    expect(text).toContain(`https://runlime.example/where#${token}`);
    await waitFor(() => expect(row?.street).toBe('Maraval Road, Port of Spain'));
    expect(screen.getByText(/You are sharing where you are\. Anyone who has your emergency link can see it until/)).toBeTruthy();
    expect(screen.queryByText('Start an emergency link')).toBeNull();
    fireEvent.press(screen.getByText('Send the emergency link'));
    expect((share.mock.lastCall![0] as { message: string }).message).toContain(token);
  });
  it('a tap in the instant the place appears already sends that place', async () => {
    render(<EmergencyScreen />);
    for (let i = 0; i < 500 && !screen.queryByText('Near Maraval Road, Port of Spain'); i++) await new Promise((r) => setImmediate(r));
    fireEvent.press(screen.getByText('Start an emergency link'));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(row?.street).toBe('Maraval Road, Port of Spain'));
  });
  it('no connection: says so and names SMS; nothing is left running', async () => {
    online = false;
    render(<EmergencyScreen />);
    fireEvent.press(await screen.findByText('Start an emergency link'));
    expect(await screen.findByText(/The link could not be started\. .*SMS/)).toBeTruthy();
    expect(linkOn()).toBeNull();
    expect(mockUpdates.on).toBe(false);
  });
  it('the location service cannot start: the link is closed again', async () => {
    mockUpdates.start.mockRejectedValueOnce(new Error('not allowed'));
    await expect(startLink(null, null)).rejects.toThrow();
    expect(row).toBeNull();
    expect(linkOn()).toBeNull();
  });
  it('two taps make one link', async () => {
    const [a, b] = await Promise.all([startLink(null, null), startLink(null, null)]);
    expect(a).toBe(b);
    expect(await startLink(null, null)).toBe(a);
    expect(mockRpc.mock.calls.filter((c) => c[0] === 'open_emergency_link')).toHaveLength(1);
  });
});

describe('with and without a run', () => {
  it('no run: the phone shows that you are sharing, positions go out and are never stored as a run', async () => {
    await startLink(null, null);
    expect(title()).toBe('You are sharing where you are');
    await gps();
    expect(fixes()).toHaveLength(1);
    clock += 5000; await gps(2); // not more often than every 15 seconds
    expect(fixes()).toHaveLength(1);
    clock += SEND_EVERY_MS; await gps(4);
    expect(fixes()).toHaveLength(2);
    expect(mockStore).not.toHaveBeenCalled();
  });
  it('a run takes the service over and gives it back; ending the run does not end the link', async () => {
    await startLink(null, null);
    expect(await startRun(false)).toEqual({ ok: true });
    expect(title()).toBe('RunLime is recording your run');
    await waitFor(() => expect(card()).toBe(1)); // the run's notification says nothing about the link, so it has its own
    clock += SEND_EVERY_MS; await gps();
    expect(fixes()).toHaveLength(1);
    expect(mockStore).toHaveBeenCalled();
    stopRun({ steps: null, weightKg: null });
    await waitFor(() => expect(title()).toBe('You are sharing where you are'));
    expect(mockUpdates.stop).not.toHaveBeenCalled();
    expect(mockHide).toHaveBeenCalledWith('runlime-elink-on');
    clock += SEND_EVERY_MS; await gps(3);
    expect(fixes()).toHaveLength(2);
    await stopLink();
    await waitFor(() => expect(mockUpdates.on).toBe(false));
  });
  it('stopping the link during a run leaves the run recording', async () => {
    await startRun(false);
    await startLink(null, null);
    await stopLink();
    expect(mockUpdates.on).toBe(true);
    expect(title()).toBe('RunLime is recording your run');
  });
  it('T-4: the phone ended the service while RunLime kept its screens: coming back to RunLime starts it again, once', async () => {
    await startLink(null, null);
    mockUpdates.start.mockClear();
    mockService = false;
    mockUpdates.start.mockImplementationOnce(async () => void (mockService = true));
    await expect(bringBackService()).resolves.toBe(true);
    expect(mockUpdates.start).toHaveBeenCalledTimes(1);
    expect(mockUpdates.start.mock.calls[0]![1]).toMatchObject({ foregroundService: { notificationTitle: 'You are sharing where you are' } });
    await bringBackService(); // it is there now
    expect(mockUpdates.start).toHaveBeenCalledTimes(1);
  });
  it('RunLime was closed by the phone: the next opening starts the service again', async () => {
    await startLink(null, null);
    mockUpdates.on = false; mockUpdates.start.mockClear();
    resetLaunchCheck();
    expect(await checkRunOnLaunch()).toBe('none');
    expect(title()).toBe('You are sharing where you are');
  });
});

describe('the street belongs to the position (FA-04)', () => {
  it('looked up again only after 100 m and at most once a minute; an old street is never sent as this one', async () => {
    await startLink(null, null);
    await gps();
    expect(fixes().at(-1)!.p_street).toBe('Maraval Road, Port of Spain');
    street = 'Long Circular Road';
    clock += 20_000; await gps(500);
    expect(fixes().at(-1)!.p_street).toBeNull();
    clock += 60_000; await gps(520);
    expect(fixes().at(-1)!.p_street).toBe('Long Circular Road, Port of Spain');
    clock += 60_000; await gps(530);
    expect(lookUp).toHaveBeenCalledTimes(2);
  });
  it('a phone clock that is ahead or behind never blocks a position', async () => {
    await startLink(null, null);
    await gps(0, clock + 600_000);
    expect(fixes()[0]!.p_age).toBe(0);
    clock += SEND_EVERY_MS; await gps(0, clock - 30_000);
    expect(fixes()[1]!.p_age).toBe(30);
  });
});

describe('6 hours, or until stopped (L-4)', () => {
  it('asks at 3 hours: no answer never stops it, yes does not extend it; reminds before the end', async () => {
    await startLink(null, null);
    await waitFor(() => expect(mockBook).toHaveBeenCalledTimes(2));
    const at = (id: string) => mockBook.mock.calls.find((c) => c[0].identifier === id)![0];
    expect(at('runlime-elink-ask').trigger.date!.getTime()).toBe(T0 + 3 * H);
    expect(at('runlime-elink-ending').trigger.date!.getTime()).toBe(T0 + 6 * H - 15 * 60_000);
    expect(at('runlime-elink-ending').content.body).toMatch(/start a new link/);
    render(<SharingNotice />);
    expect(screen.queryByText('Do you still need it?')).toBeNull();
    clock = T0 + 3 * H; await gps();
    expect(screen.getByText('Do you still need it?')).toBeTruthy();
    clock = T0 + 5 * H; await gps();
    expect(linkOn()).not.toBeNull(); // no answer
    const end = linkOn()!.expires;
    fireEvent.press(screen.getByText('Yes, still needed'));
    expect(screen.queryByText('Do you still need it?')).toBeNull();
    expect(linkOn()!.expires).toBe(end);
    clock = T0 + 6 * H - 14 * 60_000; await gps();
    expect(screen.getByText(/start a new link on the Emergency screen/)).toBeTruthy();
  });
  it('at 6 hours sending and the service stop; the last street can be removed at once', async () => {
    await startLink(null, null);
    await gps();
    const n = fixes().length;
    keepLink();
    clock = T0 + 6 * H; await gps(50);
    expect(fixes()).toHaveLength(n);
    await waitFor(() => expect(mockUpdates.on).toBe(false));
    render(<SharingNotice />);
    expect(screen.getByText(/ended at .* It no longer shows your position\. People who have it can still see your last known street/)).toBeTruthy();
    fireEvent.press(screen.getByText('Remove it now'));
    await waitFor(() => expect(row).toBeNull());
    expect(await screen.findByText(/Your emergency link is closed/)).toBeTruthy();
    fireEvent.press(screen.getByText('OK'));
    expect(linkNotice()).toBeNull();
  });
  it('a day later the phone has forgotten it', async () => {
    await startLink(null, null);
    clock = T0 + 30 * H;
    expect(linkNotice()).toBeNull();
    tidyLink();
    expect(mockKept.elink).toBeNull();
  });
});

describe('stop', () => {
  it('with a connection: closed at once, and the phone says so', async () => {
    await startLink(null, null);
    render(<SharingNotice />);
    fireEvent.press(screen.getByTestId('stop-link'));
    expect(await screen.findByText(/Your emergency link is closed/)).toBeTruthy();
    expect(row).toBeNull();
    expect([...new Set(mockUnbook.mock.calls.map((c) => c[0]))].sort()).toEqual(['runlime-elink-ask', 'runlime-elink-ending']);
    clock += SEND_EVERY_MS; await gps();
    expect(fixes()).toHaveLength(0);
  });
  it('without a connection: sending stops at once, the request is kept through a restart and tried until it works', async () => {
    await startLink(null, null);
    online = false;
    expect(await stopLink()).toBe(false);
    expect(linkOn()).toBeNull();
    expect(mockUpdates.on).toBe(false);
    function App() { useCloseLinks('me'); return <SharingNotice />; }
    jest.useFakeTimers({ now: clock }); // the test's own day: on the real one this link ran out on 24 Dec 2026, 18:00 UTC
    try {
      render(<App />);
      await act(async () => { await jest.advanceTimersByTimeAsync(100); });
      expect(screen.getByText(/the emergency link is not closed yet/)).toBeTruthy();
      online = true;
      await act(async () => { await jest.advanceTimersByTimeAsync(15_000); });
      expect(row).toBeNull();
      expect(screen.getByText(/Your emergency link is closed/)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
  it('another account on the phone cannot close it, and is told nothing; no false success', async () => {
    await startLink(null, null);
    mockUser = 'other';
    expect(await stopLink()).toBe(false);
    expect(row).not.toBeNull();
    mockUser = 'me';
    await retryLinkClosing();
    expect(row).toBeNull();
  });
  it('a stop in the moment of starting leaves no service and no reminder behind', async () => {
    let free: () => void = () => undefined;
    mockUpdates.start.mockImplementationOnce(() => new Promise<undefined>((r) => { free = () => r(undefined); }));
    const going = startLink(null, null);
    await waitFor(() => expect(linkOn()).not.toBeNull());
    await stopLink();
    free();
    await expect(going).rejects.toThrow();
    await waitFor(() => expect(mockUpdates.on).toBe(false));
    // and just after starting, while the reminders are still being booked
    let booked: () => void = () => undefined;
    mockBook.mockImplementationOnce(() => new Promise<string>((r) => { booked = () => r('x'); }));
    await startLink(null, null);
    await waitFor(() => expect(mockBook).toHaveBeenCalled());
    await stopLink();
    mockUnbook.mockClear();
    booked();
    await waitFor(() => expect(mockUnbook).toHaveBeenCalledWith('runlime-elink-ending'));
  });
  it('a stop while a position is on its way wins', async () => {
    await startLink(null, null);
    let free: () => void = () => undefined;
    lookUp.mockImplementationOnce(() => new Promise((r) => { free = () => r({ ok: true, json: async () => ({ display_name: 'X' }) } as Response); }));
    const going = gps();
    await stopLink();
    free();
    await going;
    expect(fixes()).toHaveLength(0);
    expect(linkOn()).toBeNull();
  });
});

describe('gaps', () => {
  it('BR-5: a request that hangs while the phone sleeps (timers stand still) does not hold up the next positions', async () => {
    await act(async () => void (await startLink(null, null)));
    lookUp.mockImplementation((_, init) => new Promise((_r, no) => init!.signal!.addEventListener('abort', () => no(new Error('aborted')))));
    clock += 1_000;
    await gps(0);
    expect(fixes()).toHaveLength(0); // waiting for the street
    clock += 20_000; // no timer has run
    await gps(0);
    expect(fixes()).toHaveLength(1);
    clock += SEND_EVERY_MS;
    await gps(0);
    expect(fixes()).toHaveLength(2);
  });
  it('no connection never ends it; the runner sees since when, and it goes on by itself', async () => {
    await startLink(null, null);
    await gps();
    online = false;
    for (let i = 0; i < 20; i++) { clock += 60_000; await gps(i); }
    expect(linkOn()).not.toBeNull();
    const n = linkNotice()!.link!;
    expect(n.state === 'on' && n.quietSince).toBe(T0);
    expect(QUIET_MS).toBeLessThan(20 * 60_000);
    online = true;
    clock += SEND_EVERY_MS; await gps(100);
    expect(row!.n).toBeGreaterThan(1);
    const back = linkNotice()!.link!;
    expect(back.state === 'on' && back.quietSince).toBeNull();
  });
  it('a sign-in that cannot be renewed without a connection is a gap, for this link and for live sharing', async () => {
    await startLink(null, null);
    mockRun.active = { id: 'r', startedAt: T0, pauses: [], pausedSince: null };
    mockRun.share = { owner: 'me', id: 'x', run: 'r', expires: T0 + 4 * H, interval: 12_000, sent: 0, until: T0 + 45_000, ttl: 45_000, accepted: T0 };
    mockUser = null;
    await gps();
    await sendPosition('r', mockFix(0));
    expect(linkOn()).not.toBeNull();
    expect(mockRun.share).not.toBeNull();
    mockUser = 'other'; // somebody else really signed in
    clock += SEND_EVERY_MS; await gps();
    expect(linkOn()).toBeNull();
  });
  it('replaced from another phone: this one stops', async () => {
    await startLink(null, null);
    row = { id: 'another', n: 0 };
    await gps();
    expect(linkOn()).toBeNull();
    await waitFor(() => expect(mockUpdates.on).toBe(false));
  });
});
