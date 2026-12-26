/**
 * T-4 (owner's walk, 23 Dec 2026; message 2026-12-23-05): the phone ended RunLime's process during a run. Android kept the
 * location task but not its service: no run card, nothing recorded, and only the Emergency card was left.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

jest.mock('@/lib/planStore', () => ({ linkRun: jest.fn() }));
jest.mock('@/lib/config', () => ({ config: { webUrl: '' } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('expo-task-manager', () => ({ defineTask: (_: string, f: unknown) => void (mockTask = f as typeof mockTask), isTaskRegisteredAsync: async () => true }));
let mockTask: (e: { data: { locations: unknown[] } }) => Promise<void>;
let mockLink: { expires: number } | null = null;
const mockSent = jest.fn(async (_: unknown) => undefined);
jest.mock('@/lib/emergencyLink', () => ({ linkOn: () => mockLink, linkNeedsLocation: (f: () => Promise<void>) => void (mockFollow = f), sendLinkFix: (l: unknown) => mockSent(l) }));
let mockFollow: () => Promise<void>;
jest.mock('@/lib/linkNotices', () => ({ showLinkCard: async () => undefined }));
let mockService = false;
const mockStart = jest.fn(async (_: string, _o: unknown) => void (mockService = true));
const mockStop = jest.fn(async () => void (mockService = false));
jest.mock('expo-location', () => ({
  startLocationUpdatesAsync: (t: string, o: unknown) => mockStart(t, o), stopLocationUpdatesAsync: () => mockStop(),
  hasStartedLocationUpdatesAsync: async () => true, Accuracy: { High: 4 }, ActivityType: { Fitness: 3 },
}));
const mockCard = jest.fn(async (_: string) => mockService);
jest.mock('expo-location/build/ExpoLocation', () => ({ __esModule: true, default: { runLimeUpdateNotificationAsync: (b: string) => mockCard(b), runLimeServiceRunningAsync: async () => mockService } }));
let mockState: Record<string, unknown> | null = null;
const mockAppend = jest.fn();
const T0 = 1_800_000_000_000;
const mockLast = T0 + 300_000;
const mockPoint = (t: number) => ({ t, lat: 10.65 + (t - 1_800_000_000_000) / 1e8, lng: -61.5, acc: 5 });
jest.mock('@/lib/runDb', () => ({
  getState: () => mockState, setState: (_: string, v: Record<string, unknown>) => void (mockState = v), getKept: () => null, setKept: jest.fn(),
  activePoints: () => [mockPoint(mockLast - 2_000), mockPoint(mockLast)], lastPoint: () => mockPoint(mockLast), appendPoints: (p: unknown) => mockAppend(p), clearActive: jest.fn(), saveRun: jest.fn(), runOwner: () => 'me', NOT_LINKED: 'none',
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'active' } }));

// eslint-disable-next-line import/first
import { bringBackService, checkRunOnLaunch, continueRun, GOES_ON_MS, newAppSession, recordingCardMissing, restoreRecordingCard, runLooksStalled, stopRun } from '@/lib/tracker';

const run = () => ({ id: 'r', startedAt: T0, pauses: [], pausedSince: null, autoPause: false });
const min = 60_000;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockStart.mockImplementation(async () => void (mockService = true));
  mockService = false;
  mockState = run();
  mockLink = null;
});

describe('the run goes on by itself when RunLime comes to the front', () => {
  it('service gone for 24 minutes: started again with the run card and its moving time, no question', async () => {
    const now = mockLast + 24 * min;
    await expect(bringBackService(now)).resolves.toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart.mock.calls[0]![1]).toMatchObject({ foregroundService: { notificationTitle: 'RunLime is recording your run' } });
    expect(mockCard).toHaveBeenLastCalledWith(expect.stringMatching(/^[0-9:]+ · /));
    expect(runLooksStalled(now + 60_000)).toBe(false); // time for the first new position
  });
  it('the service is there: nothing is started again', async () => {
    mockService = true;
    await expect(bringBackService(mockLast + min)).resolves.toBe(true);
    expect(mockStart).not.toHaveBeenCalled();
  });
  it('a paused run gets its service back and stays paused', async () => {
    mockState = { ...run(), pausedSince: mockLast };
    await bringBackService(mockLast + 3 * GOES_ON_MS);
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockState).toMatchObject({ pausedSince: mockLast });
  });
  it('it cannot be started: the run screen gets "Show it again"', async () => {
    mockStart.mockRejectedValue(new Error('not allowed'));
    await expect(bringBackService(mockLast + min)).resolves.toBe(false);
    expect(recordingCardMissing()).toBe(true);
  });
  it('a stopped run, no run, and a run left for more than an hour are left alone', async () => {
    mockState = { ...run(), stopRequestedAt: mockLast };
    await bringBackService(mockLast + min);
    mockState = null;
    await bringBackService(mockLast + min);
    mockState = run();
    await bringBackService(mockLast + GOES_ON_MS + 1);
    expect(mockStart).not.toHaveBeenCalled();
  });
  it('Stop while the service is being started: it goes off again', async () => {
    mockStart.mockImplementation(async () => { mockService = true; stopRun({ steps: null, weightKg: null }); });
    await bringBackService(mockLast + min);
    expect(mockService).toBe(false);
  });
  it('a fresh start of the app: 24 minutes goes on by itself, more than an hour asks', async () => {
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + 24 * min)).resolves.toBe('live');
    expect(mockStart).toHaveBeenCalledTimes(1);
    mockState = run();
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + GOES_ON_MS + 1)).resolves.toBe('unfinished');
  });
});

describe('BR-7: the question after an hour always comes, and never costs the emergency link its service', () => {
  const LINK = { foregroundService: { notificationTitle: 'You are sharing where you are' } };
  it('the service cannot start: opening RunLime every 20 minutes does not move the hour on', async () => {
    mockStart.mockRejectedValue(new Error('not allowed'));
    for (const m of [20, 40, 59]) await bringBackService(mockLast + m * min);
    expect(mockStart).toHaveBeenCalledTimes(3);
    await bringBackService(mockLast + 61 * min);
    expect(mockStart).toHaveBeenCalledTimes(3); // left alone now
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + 61 * min)).resolves.toBe('unfinished');
  });
  it('nor when it starts but no position ever comes', async () => {
    for (const m of [20, 40, 59]) { mockService = false; await bringBackService(mockLast + m * min); }
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + 61 * min)).resolves.toBe('unfinished');
  }, 20_000);
  it('brought back just before the hour and opened again just after it: the question comes', async () => {
    await bringBackService(mockLast + GOES_ON_MS - 10_000); // the service is on again, but no position comes
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + GOES_ON_MS + 10_000)).resolves.toBe('unfinished');
    // A paused run stays live, however long ago the last position was.
    mockState = { ...run(), pausedSince: mockLast };
    mockService = true;
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + 3 * GOES_ON_MS)).resolves.toBe('live');
  });
  it('a Continue that fails leaves the run waiting: positions of the link are not stored in it, during and after', async () => {
    const l = { timestamp: mockLast + GOES_ON_MS, coords: { latitude: 10.7, longitude: -61.5, accuracy: 5 } };
    for (const waits of [{ askedAt: mockLast + GOES_ON_MS }, { stopRequestedAt: mockLast + 1_000 }]) {
      mockState = { ...run(), ...waits };
      mockLink = { expires: Number.MAX_SAFE_INTEGER };
      mockStart.mockImplementation(async () => { await mockTask({ data: { locations: [l] } }); throw new Error('not allowed'); });
      await expect(continueRun()).resolves.toBe(false);
      expect(mockState).toMatchObject(waits);
      await mockTask({ data: { locations: [{ ...l, timestamp: l.timestamp + 5_000 }] } });
    }
    expect(mockSent).toHaveBeenCalledTimes(4);
    expect(mockAppend).not.toHaveBeenCalled();
    // Stop pressed while Continue is still starting: Stop wins.
    // IR13-12: pressed once. Stop itself gives the service to the link, so a mock that pressed Stop at every start never ended.
    mockStart.mockReset();
    mockStart.mockImplementation(async () => void (mockService = true));
    mockStart.mockImplementationOnce(async () => { stopRun({ steps: null, weightKg: null }); });
    const at = mockState!.stopRequestedAt;
    await continueRun();
    await new Promise((r) => setImmediate(r));
    expect(mockStart.mock.calls.map((c) => (c[1] as typeof LINK).foregroundService.notificationTitle)).toEqual(['RunLime is recording your run', LINK.foregroundService.notificationTitle]);
    expect(mockState!.stopRequestedAt).toBeDefined();
    expect(mockState!.stopRequestedAt).not.toBe(at);
    // A Continue that works ends the waiting.
    mockStart.mockImplementation(async () => void (mockService = true));
    await expect(continueRun()).resolves.toBe(true);
    expect(mockState!.stopRequestedAt).toBeUndefined();
    expect(mockState!.askedAt).toBeUndefined();
  });
  it("a Continue that fails does not count as the runner's tap", async () => {
    mockStart.mockRejectedValue(new Error('not allowed'));
    await expect(continueRun()).resolves.toBe(false);
    expect(mockState!.continuedAt).toBeUndefined();
  });
  it('a run left for more than an hour with a link on: the link gets its service back, the run still asks', async () => {
    mockLink = { expires: Number.MAX_SAFE_INTEGER };
    await expect(bringBackService(mockLast + GOES_ON_MS + 1)).resolves.toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart.mock.calls[0]![1]).toMatchObject(LINK);
    // Its positions go to the link only: the run does not grow or come alive by them.
    const l = { timestamp: mockLast + GOES_ON_MS, coords: { latitude: 10.7, longitude: -61.5, accuracy: 5 } };
    await mockTask({ data: { locations: [l] } });
    expect(mockSent).toHaveBeenCalledTimes(1);
    expect(mockAppend).not.toHaveBeenCalled();
    newAppSession();
    await expect(checkRunOnLaunch(mockLast + GOES_ON_MS + 2)).resolves.toBe('unfinished');
    // Continue: the run has the service again, and its positions count.
    await expect(continueRun()).resolves.toBe(true);
    expect(mockStart.mock.calls.at(-1)![1]).toMatchObject({ foregroundService: { notificationTitle: 'RunLime is recording your run' } });
    await mockTask({ data: { locations: [{ ...l, timestamp: l.timestamp + 5_000 }] } });
    expect(mockAppend).toHaveBeenCalledTimes(1);
  });
  it('a link started while the run waits for an answer gets the service', async () => {
    newAppSession();
    await checkRunOnLaunch(mockLast + GOES_ON_MS + 1);
    mockStart.mockClear();
    mockLink = { expires: Number.MAX_SAFE_INTEGER };
    await mockFollow();
    expect(mockStart.mock.calls[0]![1]).toMatchObject(LINK);
  });
});

describe('the phone part (Kotlin, proved on the emulator: scripts/android-phase7-restart.sh)', () => {
  const patch = readFileSync(join(__dirname, '../../../patches/expo-location@57.0.21.patch'), 'utf8').split('\n').filter((l) => l.startsWith('+')).join('\n');
  it('the run card is ongoing like the Emergency card, and Android starts it again by itself', () => {
    expect(patch.match(/\.setOngoing\(true\)/g)).toHaveLength(2);
    expect(patch).toMatch(/START_FLAG_REDELIVERY/);
    // Android 14 starts the service again by itself: it is taken over, and Stop ends it (emulator run 51392541375).
    expect(patch).toMatch(/\(mService \?: LocationTaskService\.runLimeLive\)\?\.stop\(\)/);
    expect(patch).toMatch(/AsyncFunction\("runLimeServiceRunningAsync"\)/);
  });
  const ms = (name: string) => {
    const [, a, b] = patch.match(new RegExp(`const val ${name} = (\\d[\\d_]*)(?: \\* (\\d[\\d_]*)L)?L?`))!;
    return Number(a!.replaceAll('_', '')) * Number((b ?? '1').replaceAll('_', ''));
  };
  it('BR-5: the Emergency card stays while the phone sleeps: renewed by an alarm that wakes it and by every position', () => {
    // A timer (postDelayed) stands still in deep sleep; the card's own limit does not.
    expect(patch).toMatch(/setAndAllowWhileIdle\(AlarmManager\.ELAPSED_REALTIME_WAKEUP/);
    expect(patch).toMatch(/android:name="\.services\.RunLimeCardAlarm"\n\+ +android:exported="false"/);
    expect(patch).toMatch(/runLimeLive\?\.runLimeKeepCard\(false\)/);
    // Android may ring 75% late; the limit outlasts two such alarms in a row, and the half hour in which the 7 an hour are used up.
    expect(ms('RUNLIME_ALONE_MS')).toBeGreaterThan(2 * 1.75 * ms('RUNLIME_ALARM_AGAIN_MS'));
    expect(ms('RUNLIME_ALARM_AGAIN_MS')).toBeGreaterThanOrEqual(9 * min); // Android allows about one in 9 minutes in deep sleep
    expect(ms('RUNLIME_ALONE_MS')).toBeLessThanOrEqual(60 * min); // T-4: a lone card still goes
  });
  it('T-4 with BR-5: with nothing left the alarm puts the notice there, under its own number so no old limit takes it away', () => {
    expect(patch).toMatch(/runLimeKeepCard\(true\) != true\) LocationTaskService\.runLimeServiceGone/);
    expect(patch).toMatch(/RUNLIME_GONE_ID, \/\/ its own number/);
    expect(ms('RUNLIME_GONE_ID')).not.toBe(ms('RUNLIME_EMERGENCY_ID'));
  });
  it('a service that Android starts again shows what is on now, not the words of an earlier run or link', () => {
    expect(patch).toMatch(/LocationTaskConsumer\.runLimeOptions\(\) \?: extras\?\.getBundle\("runLimeOptions"\)/);
    expect(patch).toMatch(/if \(mService != null\) runLimeOptions\(\)\?\.let \{ mService\?\.startForeground\(it\) \}/);
  });
  it('Android ends only the service: the notice says so', () => {
    expect(patch).toMatch(/val ended = runLimeInFront[^\n]*\n(?:\+[^\n]*\n)*?\+ +if \(ended\) runLimeServiceGone\(applicationContext\)/);
  });
  it('every screen asks for it, at the start and each time RunLime comes to the front', () => {
    const layout = readFileSync(join(__dirname, '../app/(app)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/useKeepRecording\(\);/);
    expect(layout).toMatch(/checkRunOnLaunch\(\)\.then\(\(\) => bringBackService\(\)\)/);
  });
});

describe('"Show it again" never answers for the runner (independent review 2026-12-24-01, finding 2)', () => {
  const l = { timestamp: mockLast + GOES_ON_MS, coords: { latitude: 10.7, longitude: -61.5, accuracy: 5 } };
  it('a run waiting for Continue, Save or Discard: nothing starts, it still waits and takes no positions', async () => {
    const asked = { askedAt: mockLast + GOES_ON_MS };
    mockState = { ...run(), ...asked };
    mockLink = { expires: Number.MAX_SAFE_INTEGER };
    await expect(restoreRecordingCard()).resolves.toBe(false);
    expect(mockStart).not.toHaveBeenCalled(); // the link keeps its own service and card
    expect(mockState).toMatchObject(asked);
    await mockTask({ data: { locations: [l] } });
    expect(mockAppend).not.toHaveBeenCalled();
    expect(mockSent).toHaveBeenCalledTimes(1);
  });
  it('the question comes while Android is starting the service: it stays, and the service goes off again', async () => {
    mockStart.mockImplementation(async () => { mockService = true; mockState = { ...mockState, askedAt: 5 }; });
    await expect(restoreRecordingCard()).resolves.toBe(false);
    expect(mockState).toMatchObject({ askedAt: 5 });
    expect(mockService).toBe(false);
  });
  it('Stop meanwhile, with an emergency link on: the link gets the service back', async () => {
    mockLink = { expires: Number.MAX_SAFE_INTEGER };
    mockStart.mockImplementationOnce(async () => { mockService = true; mockState = { ...mockState, stopRequestedAt: 5 }; });
    await expect(restoreRecordingCard()).resolves.toBe(false);
    expect(mockStart.mock.calls.at(-1)![1]).toMatchObject({ foregroundService: { notificationTitle: 'You are sharing where you are' } });
  });
  it('another run started meanwhile keeps its service, and Continue never touches it', async () => {
    mockStart.mockImplementationOnce(async () => { mockService = true; mockState = { ...run(), id: 'other' }; });
    await expect(restoreRecordingCard()).resolves.toBe(false);
    expect(mockStop).not.toHaveBeenCalled();
    mockState = { ...run(), askedAt: 5 };
    mockStart.mockImplementationOnce(async () => { mockState = { ...run(), id: 'other', askedAt: 5 }; });
    await continueRun();
    expect(mockState).toMatchObject({ id: 'other', askedAt: 5 });
  });
  it('an ordinary run: the service and its card come back; a card that fails says so', async () => {
    await expect(restoreRecordingCard()).resolves.toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    mockCard.mockResolvedValueOnce(false);
    await expect(restoreRecordingCard()).resolves.toBe(false);
    expect(mockState).toMatchObject({ id: 'r' });
  });
});
