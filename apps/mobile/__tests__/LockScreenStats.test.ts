jest.mock('@/lib/config', () => ({ config: { webUrl: '' } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
// Lock-screen stats (owner A5.3, free; message 2026-12-12-01): the recording notification shows moving time and
// distance while the app is in the background, at most every 5 s. The native side is our expo-location patch.
// Since 14 Dec the text goes through the patch's notification-only call; location updates are never re-sent.
const mockStart = jest.fn(async () => undefined);
const mockNotify = jest.fn(async (_body: string) => true);
let mockNative: unknown = { runLimeUpdateNotificationAsync: (b: string) => mockNotify(b) };
jest.mock('expo-location/build/ExpoLocation', () => ({
  __esModule: true,
  get default() {
    return mockNative;
  },
}));
jest.mock('expo-location', () => ({
  startLocationUpdatesAsync: (...a: unknown[]) => mockStart(...(a as [])),
  Accuracy: { High: 4 },
  ActivityType: { Fitness: 3 },
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
const mockActive: Record<string, unknown> = { id: 'r', startedAt: 0, pauses: [], pausedSince: null, autoPause: false };
let mockSetting: unknown = true;
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_k: string, fallback: unknown) => (mockSetting === undefined ? fallback : mockSetting) }));
jest.mock('@/lib/runDb', () => ({
  getState: () => mockActive,
  // 5 minutes north at 4 m/s, one fix every 2 s (8 m apart): about 1.2 km at about 4:10 /km.
  activePoints: () => Array.from({ length: 151 }, (_, i) => ({ t: i * 2_000, lat: 10.65 + (i * 8) / 111_195, lng: -61.5, acc: 5 })),
  appendPoints: jest.fn(),
  setState: jest.fn(),
  clearActive: jest.fn(),
  saveRun: jest.fn(),
  runOwner: () => 'B',
  NOT_LINKED: 'none',
}));
let mockAppState = 'background';
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    get currentState() {
      return mockAppState;
    },
  },
}));

// eslint-disable-next-line import/first
import { continueRun, pauseRun, recordingCardMissing, restoreRecordingCard, resumeRun, LOCK_SCREEN_EVERY_MS, lockScreenStatsEnabled, lockScreenText, updateLockScreenStats } from '@/lib/tracker';

beforeEach(() => (mockStart.mockClear(), mockNotify.mockClear()));

describe('lock-screen stats', () => {
  it('text: moving time, distance and average pace (message 2026-12-13-06 §1.5); Paused / Auto-paused when stopped', () => {
    expect(lockScreenText({ movingS: 754, distanceM: 2345, avgPaceSPerKm: 322, paused: false })).toBe('12:34 · 2.35 km · 5:22 /km');
    expect(lockScreenText({ movingS: 3725, distanceM: 10000, avgPaceSPerKm: 373, paused: true })).toBe('1:02:05 · 10.00 km · 6:13 /km · Paused');
    expect(lockScreenText({ movingS: 600, distanceM: 1900, avgPaceSPerKm: 316, paused: false, autoPaused: true })).toBe('10:00 · 1.90 km · 5:16 /km · Auto-paused');
    // No pace before 100 m (the run screen shows none either).
    expect(lockScreenText({ movingS: 20, distanceM: 50, avgPaceSPerKm: null, paused: false })).toBe('0:20 · 0.05 km');
  });

  it('in the background: changes the notification text only, at most every 5 s, never re-sending location options', async () => {
    expect(await updateLockScreenStats(400_000)).toBe(true);
    expect(mockNotify.mock.calls[0]![0]).toMatch(/^\d+:\d\d · \d+\.\d\d km · \d+:\d\d \/km$/);
    expect(await updateLockScreenStats(400_000 + LOCK_SCREEN_EVERY_MS - 1)).toBe(false);
    expect(await updateLockScreenStats(400_000 + LOCK_SCREEN_EVERY_MS)).toBe(true);
    expect(mockNotify).toHaveBeenCalledTimes(2);
    // Emulator run 49213971617 (run screen fell over after unlock): restarting location updates from here is the suspect.
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('not while the app is open (the run screen shows the numbers), and errors never break recording', async () => {
    mockAppState = 'active';
    expect(await updateLockScreenStats(900_000)).toBe(false);
    mockAppState = 'background';
    mockNotify.mockRejectedValueOnce(new Error('no service'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await updateLockScreenStats(1_000_000)).toBe(false);
    expect(warn).toHaveBeenCalledWith('lock-screen stats: no service');
    // A build without the patch: nothing is called, recording goes on.
    mockNative = null;
    expect(await updateLockScreenStats(2_000_000)).toBe(false);
    expect(warn).toHaveBeenLastCalledWith('lock-screen stats: notification update unavailable (unpatched build)');
    mockNative = { runLimeUpdateNotificationAsync: (b: string) => mockNotify(b) };
    warn.mockRestore();
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('IR-09: a failed update is tried again with the next position; two in a row = missing; one that works = back', async () => {
    mockNotify.mockResolvedValueOnce(true);
    expect(await updateLockScreenStats(3_000_000)).toBe(true);
    expect(recordingCardMissing()).toBe(false);
    mockNotify.mockResolvedValueOnce(false).mockResolvedValueOnce(false);
    expect(await updateLockScreenStats(3_006_000)).toBe(false);
    expect(recordingCardMissing()).toBe(false);
    expect(await updateLockScreenStats(3_008_000)).toBe(false); // 2 s later, not 5
    expect(recordingCardMissing()).toBe(true);
    expect(await updateLockScreenStats(3_010_000)).toBe(true);
    expect(recordingCardMissing()).toBe(false);
  });

  it('IR-09: Pause and Resume bring the notification up to date at once, also with the app open', async () => {
    mockAppState = 'active';
    const db = jest.requireMock('@/lib/runDb') as { setState: jest.Mock };
    db.setState.mockImplementation((_k: string, v: object) => Object.assign(mockActive, v));
    pauseRun();
    expect(mockNotify).toHaveBeenCalledTimes(1);
    expect(mockNotify.mock.calls[0]![0]).toMatch(/· Paused$/);
    resumeRun();
    expect(mockNotify).toHaveBeenCalledTimes(2);
    expect(mockNotify.mock.calls[1]![0]).not.toMatch(/Paused/);
    db.setState.mockReset();
    Object.assign(mockActive, { pauses: [], pausedSince: null });
    mockAppState = 'background';
  });

  it('IR-09: "Show it again" asks Android for the recording service once and checks the result', async () => {
    expect(await restoreRecordingCard()).toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    mockNotify.mockResolvedValueOnce(false);
    expect(await restoreRecordingCard()).toBe(false);
  });

  it('off switch: tracker.lockscreen_stats_enabled false → the notification is never touched (message 2026-12-12-02)', async () => {
    mockActive.lockScreen = false;
    expect(await updateLockScreenStats(9_000_000)).toBe(false);
    expect(mockNotify).not.toHaveBeenCalled();
    delete mockActive.lockScreen;
  });

  it('setting read at Start: on by default, off only when exactly false', async () => {
    mockSetting = undefined;
    expect(await lockScreenStatsEnabled()).toBe(true);
    mockSetting = 'false';
    expect(await lockScreenStatsEnabled()).toBe(true);
    mockSetting = false;
    expect(await lockScreenStatsEnabled()).toBe(false);
    mockSetting = true;
  });
});

it('FA-02: the recording notification names what is recorded; a walk never says run', async () => {
  for (const [activity, title] of [['walk', 'RunLime is recording your walk'], ['run', 'RunLime is recording your run']]) {
    mockStart.mockClear();
    mockActive.activity = activity;
    await continueRun().catch(() => undefined);
    const service = (mockStart.mock.calls as unknown as [string, { foregroundService: { notificationTitle: string; notificationBody: string } }][])[0]![1].foregroundService;
    expect(service.notificationTitle).toBe(title);
    if (activity === 'walk') expect(service.notificationBody).not.toMatch(/\brun/);
  }
  delete mockActive.activity;
});
