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
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn(), isTaskRegisteredAsync: async () => true }));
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
const T0 = 1_800_000_000_000;
const mockLast = T0 + 300_000;
const mockPoint = (t: number) => ({ t, lat: 10.65 + (t - 1_800_000_000_000) / 1e8, lng: -61.5, acc: 5 });
jest.mock('@/lib/runDb', () => ({
  getState: () => mockState, setState: (_: string, v: Record<string, unknown>) => void (mockState = v), getKept: () => null, setKept: jest.fn(),
  activePoints: () => [mockPoint(mockLast - 2_000), mockPoint(mockLast)], lastPoint: () => mockPoint(mockLast), appendPoints: jest.fn(), clearActive: jest.fn(), saveRun: jest.fn(), runOwner: () => 'me', NOT_LINKED: 'none',
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'active' } }));

// eslint-disable-next-line import/first
import { bringBackService, checkRunOnLaunch, GOES_ON_MS, newAppSession, recordingCardMissing, runLooksStalled, stopRun } from '@/lib/tracker';

const run = () => ({ id: 'r', startedAt: T0, pauses: [], pausedSince: null, autoPause: false });
const min = 60_000;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockStart.mockImplementation(async () => void (mockService = true));
  mockService = false;
  mockState = run();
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

describe('the phone part (Kotlin, proved on the emulator: scripts/android-phase7-restart.sh)', () => {
  const patch = readFileSync(join(__dirname, '../../../patches/expo-location@57.0.21.patch'), 'utf8').split('\n').filter((l) => l.startsWith('+')).join('\n');
  it('the run card is ongoing like the Emergency card, and the Emergency card never outlives its service for long', () => {
    expect(patch.match(/\.setOngoing\(true\)/g)).toHaveLength(2);
    expect(patch).toMatch(/setTimeoutAfter\(RUNLIME_ALONE_MS\)/);
    expect(patch).toMatch(/START_FLAG_REDELIVERY/);
    // Android 14 starts the service again by itself: it is taken over, and Stop ends it (emulator run 51392541375).
    expect(patch).toMatch(/\(mService \?: LocationTaskService\.runLimeLive\)\?\.stop\(\)/);
    expect(patch).toMatch(/AsyncFunction\("runLimeServiceRunningAsync"\)/);
  });
  it('every screen asks for it, at the start and each time RunLime comes to the front', () => {
    const layout = readFileSync(join(__dirname, '../app/(app)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/useKeepRecording\(\);/);
    expect(layout).toMatch(/checkRunOnLaunch\(\)\.then\(\(\) => bringBackService\(\)\)/);
  });
});
