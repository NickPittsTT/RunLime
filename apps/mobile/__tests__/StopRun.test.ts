const mockLinkRun=jest.fn().mockResolvedValue(undefined);
jest.mock('@/lib/planStore',()=>({linkRun:(...args:unknown[])=>mockLinkRun(...args)}));
jest.mock('@/lib/config', () => ({ config: { webUrl: '' } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
// Message 2026-12-12-03 (owner's walk): Stop must always finish, even when Android's location service throws or never
// answers. The summary comes first; stopping the service runs in the background with a 5 s limit.
const mockStopUpdates = jest.fn<Promise<void>, []>();
const mockRegistered = jest.fn<Promise<boolean>, []>(async () => true);
jest.mock('expo-location', () => ({
  stopLocationUpdatesAsync: () => mockStopUpdates(),
  startLocationUpdatesAsync: jest.fn(async () => undefined),
  hasStartedLocationUpdatesAsync: jest.fn(async () => true),
  Accuracy: { High: 4 },
  ActivityType: { Fitness: 3 },
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn(), isTaskRegisteredAsync: () => mockRegistered() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_k: string, f: unknown) => f }));
let mockState: Record<string, unknown> | null = null;
const mockSetState = jest.fn((_k: string, v: Record<string, unknown> | null) => {
  mockState = v;
});
jest.mock('@/lib/runDb', () => ({
  getState: () => mockState,
  setState: (k: string, v: Record<string, unknown> | null) => mockSetState(k, v),
  activePoints: () => [
    { t: 1_000, lat: 10.65, lng: -61.5, acc: 5 },
    { t: 301_000, lat: 10.6635, lng: -61.5, acc: 5 },
  ],
  lastPoint: () => ({ t: 301_000, lat: 10.6635, lng: -61.5, acc: 5 }),
  appendPoints: jest.fn(),
  clearActive: jest.fn(),
  saveRun: jest.fn(),
  leftRecordings: () => [], runKnown: () => false,
  runOwner: () => 'B',
  NOT_LINKED: 'none',
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'active' } }));

// eslint-disable-next-line import/first
import { lastPosition, keepFinishedRun, appSession, checkRunOnLaunch, continueRun, endRecordingForSignOut, newAppSession, resetLaunchCheck, runLooksStalled, setAutoPause, GOES_ON_MS, STALE_AFTER_MS, STALE_FIRST_FIX_MS, stopLocationUpdatesSafely, stopRun, unfinishedSummary } from '@/lib/tracker';

// Read before beforeEach clears the mocks: the task the tracker registered with Android.
const onLocations = (jest.requireMock('expo-task-manager') as { defineTask: jest.Mock }).defineTask.mock.calls[0]![1] as (d: unknown) => Promise<void>;
const run = () => ({ id: 'r1', startedAt: 0, pauses: [], pausedSince: null, autoPause: false });
beforeEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockState = run();
  resetLaunchCheck();
});

describe('Stop always finishes', () => {
  it('returns the summary at once and marks the run as stopped, before Android answers', async () => {
    jest.useFakeTimers();
    mockStopUpdates.mockReturnValue(new Promise(() => undefined)); // never answers
    const r = stopRun({ steps: null, weightKg: null });
    expect(r?.id).toBe('r1');
    expect(r?.ended_at).toEqual(expect.any(String));
    expect(mockState?.stopRequestedAt).toEqual(expect.any(Number));
    await jest.advanceTimersByTimeAsync(5_000); // the background stop gives up and logs; recording is retried at next start
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('timed out'));
  });

  it('stopping the service throws → Stop still returns the run; the safe stop reports false and logs', async () => {
    mockStopUpdates.mockRejectedValue(new Error('MIUI said no'));
    expect(stopRun({ steps: 10, weightKg: 70 })?.steps).toBe(10);
    await new Promise((r) => setImmediate(r)); // let the background stop from stopRun finish
    await expect(stopLocationUpdatesSafely()).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalled();
  });

  it('stopping the service never answers → the safe stop gives up after the time limit', async () => {
    jest.useFakeTimers();
    mockStopUpdates.mockReturnValue(new Promise(() => undefined));
    const p = stopLocationUpdatesSafely(5_000);
    await jest.advanceTimersByTimeAsync(5_000);
    await expect(p).resolves.toBe(false);
  });

  it('normal case: the service stops → true', async () => {
    mockStopUpdates.mockResolvedValue(undefined);
    await expect(stopLocationUpdatesSafely()).resolves.toBe(true);
  });

  it('next app start after a Stop that was not saved: recording is stopped again and the run is offered as unfinished', async () => {
    mockState = { ...run(), stopRequestedAt: 400_000 };
    mockStopUpdates.mockResolvedValue(undefined);
    await expect(checkRunOnLaunch()).resolves.toBe('unfinished');
    expect(mockStopUpdates).toHaveBeenCalled();
    expect(unfinishedSummary()?.endedAt).toBe(400_000); // ends when the runner stopped, not at the last fix
  });

  it('next app start after Save following a hung stop: recording still on with no run → stopped', async () => {
    mockState = null; // saved: the active run is gone, but the service was never stopped
    mockStopUpdates.mockResolvedValue(undefined);
    await expect(checkRunOnLaunch()).resolves.toBe('none');
    expect(mockStopUpdates).toHaveBeenCalled();
  });

  it('no active run → Stop returns null and touches nothing', () => {
    mockState = null;
    expect(stopRun({ steps: null, weightKg: null })).toBeNull();
    expect(mockStopUpdates).not.toHaveBeenCalled();
  });

  it('reopen after swipe-away with the process still alive: a new app session checks again (not the stale answer)', async () => {
    // Session 1: run recording, fresh fix → live.
    const s1 = newAppSession();
    await expect(checkRunOnLaunch(301_500)).resolves.toBe('live');
    // Same session: the cached answer, even if fixes stop (a tunnel never triggers the prompt).
    await expect(checkRunOnLaunch(900_000)).resolves.toBe('live');
    // The app's screens are created again (reopen): a fresh check sees recording went stale.
    const s2 = newAppSession();
    expect(s2).toBe(s1 + 1);
    expect(appSession()).toBe(s2);
    // T-4: stopped 10 minutes ago → it goes on by itself; stopped more than an hour ago → the runner is asked.
    await expect(checkRunOnLaunch(900_000)).resolves.toBe('live');
    expect((mockState as { broughtBackAt?: number }).broughtBackAt).toEqual(expect.any(Number)); // not the runner's tap (BR-7)
    mockState = run();
    newAppSession();
    await expect(checkRunOnLaunch(301_000 + GOES_ON_MS + 1)).resolves.toBe('unfinished');
  });

  it('Continue recording: the stalled prompt does not come straight back (measured from the tap until a new fix)', async () => {
    // Last fix at 301 s; long after it the run looks stalled.
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    expect(runLooksStalled(1_000_000)).toBe(true);
    await continueRun();
    expect((mockState as { continuedAt?: number }).continuedAt).toBe(1_000_000);
    expect(runLooksStalled(1_000_000 + 5_000)).toBe(false); // right after the tap
    expect(runLooksStalled(1_000_000 + STALE_FIRST_FIX_MS - 1)).toBe(false);
    expect(runLooksStalled(1_000_000 + STALE_FIRST_FIX_MS + 1)).toBe(true); // still no fix after the allowance
  });
  it('B2: never stalled while paused or stopping; after Resume it measures from the Resume tap', async () => {
    // Paused since 400 s (last fix 301 s): ten minutes later still not stalled, and a reopen finds it live.
    mockState = { ...run(), pausedSince: 400_000 };
    expect(runLooksStalled(1_000_000)).toBe(false);
    newAppSession();
    await expect(checkRunOnLaunch(1_000_000)).resolves.toBe('live');
    // Stop confirmed: no stalled prompt.
    mockState = { ...run(), stopRequestedAt: 400_000 };
    expect(runLooksStalled(1_000_000)).toBe(false);
    // Resumed at 950 s after a long pause with no fixes: not stalled 20 s later, stalled after STALE_AFTER_MS (30 s, C2).
    mockState = { ...run(), pauses: [[400_000, 950_000]] };
    expect(runLooksStalled(970_000)).toBe(false);
    expect(runLooksStalled(950_000 + 30_001)).toBe(true);
    newAppSession();
    await expect(checkRunOnLaunch(980_000)).resolves.toBe('live');
  });
  it('C2: the "Recording stopped" prompt shows after 30 s without a fix once the run has fixes; first fix keeps its allowance', async () => {
    expect(STALE_AFTER_MS).toBe(30_000);
    // Last fix at 301 s (see run()): 29 s later not stalled, 31 s later stalled.
    mockState = run();
    expect(runLooksStalled(301_000 + 29_000)).toBe(false);
    expect(runLooksStalled(301_000 + 31_000)).toBe(true);
    // Paused or stopping: never, however long.
    mockState = { ...run(), pausedSince: 302_000 };
    expect(runLooksStalled(301_000 + 600_000)).toBe(false);
    mockState = { ...run(), stopRequestedAt: 302_000 };
    expect(runLooksStalled(301_000 + 600_000)).toBe(false);
    // A reopen within the launch limit still finds a recording run live (the launch check keeps its 60 s).
    mockState = run();
    newAppSession();
    await expect(checkRunOnLaunch(301_000 + 45_000)).resolves.toBe('live');
  });
  it('C1: switching auto-pause during a run is stored with the run, from that moment only', () => {
    mockState = { ...run(), autoPause: true };
    setAutoPause(false, 300_000);
    setAutoPause(false, 310_000); // no change: not stored twice
    setAutoPause(true, 500_000);
    expect(mockState).toMatchObject({ autoPause: true, autoPauseAtStart: true, autoPauseChanges: [[300_000, false], [500_000, true]] });
  });
  it('a position from before Start is not part of the run; a phone clock that differs from GPS still records', async () => {
    const db = jest.requireMock('@/lib/runDb') as { appendPoints: jest.Mock };
    const send = (t: number) => onLocations({ data: { locations: [{ timestamp: t, coords: { latitude: 10, longitude: -61, accuracy: 5 } }] } });
    mockState = { ...run(), startedAt: 1_000_000, lockScreen: false };
    await send(640_000); // the phone's last known position, 6 minutes old
    await send(640_000); // the same one again
    expect(db.appendPoints).not.toHaveBeenCalled();
    await send(998_000); // normal first fix, just before the tap
    await send(1_002_000);
    expect(db.appendPoints).toHaveBeenCalledTimes(2);
    db.appendPoints.mockClear();
    // Phone clock 2 minutes ahead of GPS: only the first position is lost, the others get the phone's time.
    const clock = jest.spyOn(Date, 'now');
    mockState = { ...run(), startedAt: 1_000_000, lockScreen: false };
    for (const at of [1_000_000, 1_002_000, 1_004_100]) {
      clock.mockReturnValue(at);
      await send(at - 120_000);
    }
    expect(db.appendPoints.mock.calls.map(([p]) => p[0].t)).toEqual([1_002_000, 1_004_100]);
    clock.mockRestore();
  });
  it('IR-13: a batch of stored positions adds no distance, route or time before Start', async () => {
    const db = jest.requireMock('@/lib/runDb') as { appendPoints: jest.Mock };
    db.appendPoints.mockClear();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(102_000);
    const batch = (...ts: number[]) => onLocations({ data: { locations: ts.map((t) => ({ timestamp: t, coords: { latitude: 10 + t / 1e9, longitude: -61, accuracy: 3 } })) } });
    mockState = { ...run(), startedAt: 100_000, lockScreen: false };
    await batch(40_000, 50_000, 60_000, 100_000, 102_000); // the reviewer's case
    expect(db.appendPoints.mock.calls.flatMap(([p]) => p.map((x: { t: number }) => x.t))).toEqual([100_000, 102_000]);
    // The same stored ones again in separate deliveries, moments apart, then live ones.
    db.appendPoints.mockClear();
    mockState = { ...run(), startedAt: 100_000, lockScreen: false };
    for (const [at, t] of [[100_100, 40_000], [100_150, 50_000], [100_200, 50_000], [100_300, 60_000], [104_000, 104_000]] as const) {
      clock.mockReturnValue(at);
      await batch(t);
    }
    expect(db.appendPoints.mock.calls.flatMap(([p]) => p.map((x: { t: number }) => x.t))).toEqual([104_000]);
    clock.mockRestore();
  });
  it('Q1: the map dot is the newest point; grey after 30 s without one; none without a run', () => {
    expect(lastPosition(302_000)).toEqual({ lat: 10.6635, lng: -61.5, accuracyM: 5, stale: false });
    expect(lastPosition(301_000 + STALE_AFTER_MS + 1)?.stale).toBe(true);
    mockState = null;
    expect(lastPosition()).toBeNull();
  });
  it('MR7-15: a run is saved for the account that pressed Start, not the one signed in at the end', async () => {
    const db = jest.requireMock('@/lib/runDb') as { saveRun: jest.Mock };
    mockStopUpdates.mockResolvedValue(undefined);
    mockState = { ...run(), owner: 'A' }; // B is signed in now
    await endRecordingForSignOut();
    expect(db.saveRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }), 'A');
  });
  it('B4: signing out during a run keeps the run and stops recording, within the 5 s limit even if Android hangs', async () => {
    jest.useFakeTimers();
    const db = jest.requireMock('@/lib/runDb') as { saveRun: jest.Mock; clearActive: jest.Mock };
    mockStopUpdates.mockReturnValue(new Promise(() => undefined)); // never answers
    let done = false;
    void endRecordingForSignOut().then(() => (done = true));
    await jest.advanceTimersByTimeAsync(0);
    expect(db.saveRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }), 'B'); // kept, so it uploads before the wipe
    expect(db.clearActive).toHaveBeenCalled();
    expect(mockStopUpdates).toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(done).toBe(true);
  });
});

it('CX-02 links the original guided slot only when its matching run is saved',async ()=>{
  mockStopUpdates.mockResolvedValue(undefined);
  const plan={owner:'alice',key:'race',revision:'one',date:'2026-12-19'};
  mockState={...run(),guided:{plan}};
  const result=stopRun({steps:100,weightKg:null})!;
  expect(mockLinkRun).not.toHaveBeenCalled();
  keepFinishedRun({...result,activity_type:'walk'});
  keepFinishedRun({...result,id:'unrelated'});
  expect(mockLinkRun).not.toHaveBeenCalled();
  keepFinishedRun(result);
  expect(mockLinkRun).toHaveBeenCalledTimes(1);
  expect(mockLinkRun).toHaveBeenCalledWith(plan,'r1');
  await new Promise(resolve=>setImmediate(resolve));
});

it('21-09: a Coach session outing returns its session date on save (walks too); other runs return none', () => {
  mockStopUpdates.mockResolvedValue(undefined);
  mockState = { ...run(), guided: { title: 'Coach', workout: { steps: [] }, coach: { date: '2027-01-04' } } };
  const result = stopRun({ steps: null, weightKg: null })!;
  expect(keepFinishedRun({ ...result, activity_type: 'walk' })).toEqual({ coachDate: '2027-01-04' });
  mockState = run();
  expect(keepFinishedRun(stopRun({ steps: null, weightKg: null })!)).toEqual({});
});
