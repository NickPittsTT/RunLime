import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';

// ---- mocks: tracker (native location + task manager), sensors, sync, prefs, router ----
const mockStart = jest.fn();
const mockStop = jest.fn();
const mockKeep = jest.fn();
let mockLive: unknown = null;
let mockVoice: { mode: 'off' | 'updates' | 'coach'; every: 'km' | 'half'; timeEveryMin: 0 | 5 | 10 } = { mode: 'off', every: 'km', timeEveryMin: 0 };
const mockVoicePrefs = () => mockVoice;
const mockSpeak = jest.fn();
jest.mock('expo-speech', () => ({ speak: (t: string) => mockSpeak(t), stop: jest.fn() }));
let mockLaunch: 'none' | 'live' | 'unfinished' = 'none';
let mockUnfinished: unknown = null;
const mockFinishUnfinished = jest.fn();
const mockDiscard = jest.fn();
let mockStalled = false;
const mockContinue = jest.fn();
const mockPreflight = jest.fn();
jest.mock('@/lib/tracker', () => ({
  preflightStart: () => mockPreflight(),
  checkRunOnLaunch: async () => mockLaunch,
  unfinishedSummary: () => mockUnfinished,
  finishUnfinishedRun: (...a: unknown[]) => mockFinishUnfinished(...a),
  startRun: (...a: unknown[]) => mockStart(...a),
  stopRun: (...a: unknown[]) => mockStop(...a),
  keepFinishedRun: (...a: unknown[]) => mockKeep(...a),
  discardActiveRun: () => mockDiscard(),
  runLooksStalled: () => mockStalled,
  lastPosition: () => ({ lat: 10.65, lng: -61.5, accuracyM: 8, stale: false }),
  continueRun: () => mockContinue(),
  updateLockScreenStats: async () => !mockCardMissing,
  recordingCardMissing: () => mockCardMissing,
  restoreRecordingCard: () => mockRestore(),
  liveSummary: () => mockLive,
  activeRun: () => (mockLive || mockUnfinished ? { autoPause: true, ...(mockGuided ? { guided: mockGuided } : {}) } : null),
  pauseRun: jest.fn(),
  resumeRun: jest.fn(),
  setAutoPause: jest.fn(),
  bestTrackedPaceS: () => 330,
  withActivity: (r: object, a: string) => ({ ...r, activity_type: a, calories_est: a === 'walk' ? 300 : 410 }),
}));
let mockGuided: unknown = null;
let mockCardMissing = false;
const mockRestore = jest.fn(async () => true);
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
const mockLinkCoach = jest.fn(async () => undefined);
const mockTold = jest.fn();
jest.mock('@/lib/coachStore', () => ({ saveTold: (_u: string, save: () => Promise<unknown>, pain?: boolean) => { mockTold(pain); void save(); }, linkCoachOuting: (...a: unknown[]) => mockLinkCoach(...(a as [])), reportPain: (u: string) => mockPain(u), painPaused: () => mockPaused, asksLevel: () => false, clearCoach: jest.fn(), resumeCoach: jest.fn(), CoachUnreadable: class extends Error {} }));
// IR12-02: what the phone knows about a pain pause, at first and right before the start.
let mockPaused = false;
let mockCoachData: object | null = {};
let mockCoachFailed: string | undefined;
const mockCheck = jest.fn(async () => 'ready');
const mockCoachOn = jest.fn();
jest.mock('@/lib/useCoach', () => ({ useCoach: (on: boolean) => (mockCoachOn(on), { data: mockCoachData, failed: mockCoachFailed, update: jest.fn(), check: mockCheck }) }));
const mockPain = jest.fn(async (_u: string) => undefined);
const mockCoachStop = jest.fn();
jest.mock('@/lib/voiceCoach', () => ({ coachOnStop: (...a: unknown[]) => mockCoachStop(...a) }));
const mockReqSteps = jest.fn();
jest.mock('expo-sensors', () => ({
  Pedometer: {
    requestPermissionsAsync: () => mockReqSteps(),
    getPermissionsAsync: async () => ({ granted: true }),
    isAvailableAsync: async () => true,
    watchStepCount: () => ({ remove: jest.fn() }),
  },
}));
const mockSync = jest.fn();
let mockRace: { eventId: string; name: string } | null = null;
jest.mock('@/lib/runSync', () => ({ syncRuns: () => mockSync(), raceToLink: async () => mockRace }));
let mockAsked = false;
let mockMotivation: unknown = true;
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({}), readPublicSetting: async (k: string, fallback: unknown) => (k === 'voice.motivation_lines_approved' ? mockMotivation : fallback) }));
jest.mock('@/lib/runPrefs', () => ({
  effectiveVoiceMode: jest.requireActual('@/lib/runPrefs').effectiveVoiceMode,
  voiceModesOffered: jest.requireActual('@/lib/runPrefs').voiceModesOffered,
  MOTIVATION_APPROVED_SETTING: 'voice.motivation_lines_approved',
  getAutoPause: async () => true,
  setAutoPausePref: jest.fn(async () => undefined),
  getWeightKg: async () => null,
  setWeightKg: jest.fn(async () => undefined),
  getVoicePrefs: async () => mockVoicePrefs(),
  setVoicePrefs: jest.fn(async () => undefined),
  getActivity: async () => 'run',
  setActivity: jest.fn(async () => undefined),
  stepsPermissionAsked: async () => mockAsked,
  markStepsPermissionAsked: jest.fn(async () => {
    mockAsked = true;
  }),
}));
let mockAllowed: boolean | null = true;
jest.mock('@/lib/entitlements', () => ({ useEntitlement: () => mockAllowed }));
const mockReplace = jest.fn();
let mockTitle: string | undefined;
jest.mock('expo-router', () => ({ Stack: { Screen: (p: { options?: { title?: string } }) => ((mockTitle = p.options?.title), null) }, useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }) }));
const mockMap = jest.fn();
jest.mock('@/components/RaceMap', () => ({ RaceMap: (p: { height?: number }) => (mockMap(p), null) }));

// eslint-disable-next-line import/first
import { chooseWorkout } from '@/lib/guided';
// eslint-disable-next-line import/first
import RunScreen from '../app/(app)/run';

const finished = { id: 'r1', started_at: '2026-10-31T10:00:00Z', ended_at: '2026-10-31T10:30:00Z', distance_m: 5010, moving_seconds: 1500, elapsed_seconds: 1620, avg_pace_sec_per_km: 299, splits: [300], steps: 5200, calories_est: 410, calories_basis: 'general', route_polyline: '', point_count: 0, event_id: null };

beforeEach(() => {
  jest.clearAllMocks();
  mockLive = null;
  mockLaunch = 'none';
  mockRace = null;
  mockUnfinished = null;
  mockGuided = null;
  mockStalled = false;
  mockAsked = false;
  mockAllowed = true;
  mockPaused = false;
  mockCoachData = {};
  mockCoachFailed = undefined;
  mockCheck.mockResolvedValue('ready');
  mockStart.mockResolvedValue({ ok: true });
  mockPreflight.mockResolvedValue(null);
});

// One warm-up render (project decision: RN lazy requires make the first render slow on CI's runner).
beforeAll(async () => {
  render(<RunScreen />);
  await screen.findByRole('button', { name: 'Start' }, { timeout: 60_000 });
  cleanup();
}, 60_000);

describe('run tracker (Phase 5)', () => {
  it('first run: asks for the step permission at Start (not at app start), then starts with auto-pause on', async () => {
    render(<RunScreen />);
    expect(mockReqSteps).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalledWith(true, undefined, expect.objectContaining({ activity: 'run' })));
    expect(mockReqSteps).toHaveBeenCalledTimes(1);
  });

  it('the step permission is asked only once; the run starts even if steps are refused', async () => {
    mockAsked = true;
    render(<RunScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    expect(mockReqSteps).not.toHaveBeenCalled();
  });

  it('location refused: explains; nothing records', async () => {
    mockStart.mockResolvedValue({ ok: false, reason: 'denied' });
    render(<RunScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText(/needs your location while the app is open/)).toBeTruthy();
  });

  it('B10: location refused at Start → no preferences saved, no step permission asked, no run started', async () => {
    mockPreflight.mockResolvedValue({ ok: false, reason: 'denied' });
    const prefs = jest.requireMock('@/lib/runPrefs') as { setWeightKg: jest.Mock; setAutoPausePref: jest.Mock };
    render(<RunScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText(/needs your location while the app is open/)).toBeTruthy();
    expect(prefs.setWeightKg).not.toHaveBeenCalled();
    expect(prefs.setAutoPausePref).not.toHaveBeenCalled();
    expect(mockReqSteps).not.toHaveBeenCalled();
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('B10: an invalid weight does not wipe the saved weight; the run still starts', async () => {
    const prefs = jest.requireMock('@/lib/runPrefs') as { setWeightKg: jest.Mock };
    render(<RunScreen />);
    fireEvent.changeText(screen.getByLabelText('Body weight in kg (optional)'), '7');
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    expect(prefs.setWeightKg).not.toHaveBeenCalled();
  });

  it('weight is optional and stays on the phone (never part of the run that is uploaded)', () => {
    render(<RunScreen />);
    expect(screen.getByText(/Your weight stays on this phone, is never sent to RunLime.*calorie estimate is saved with your run\. Coach keeps its own weight/)).toBeTruthy();
    expect(Object.keys(finished)).not.toContain('weight');
  });

  it('IR-09: a missing recording notification is said on the screen, with a button to show it again', async () => {
    jest.useFakeTimers();
    mockLive = { distanceM: 1234, movingS: 400, elapsedS: 420, avgPaceSPerKm: 324, splits: [], route: [], paused: false };
    mockLaunch = 'live';
    mockCardMissing = true;
    render(<RunScreen />);
    await act(async () => jest.advanceTimersByTimeAsync(9_000));
    expect(screen.queryByTestId('card-missing')).toBeNull();
    await act(async () => jest.advanceTimersByTimeAsync(2_000));
    expect(screen.getByTestId('card-missing')).toBeTruthy();
    mockCardMissing = false;
    fireEvent.press(screen.getByText('Show it again'));
    await act(async () => jest.advanceTimersByTimeAsync(0));
    expect(mockRestore).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('card-missing')).toBeNull();
    jest.useRealTimers();
  });

  it('C5 (message 2026-12-13-01): the header says "Auto-paused" while auto-paused, "Running" when moving again', async () => {
    mockLive = { distanceM: 1234, movingS: 400, elapsedS: 420, avgPaceSPerKm: 324, splits: [], route: [], autoPaused: true, paused: false };
    mockLaunch = 'live';
    render(<RunScreen />);
    expect(await screen.findByText('1.23 km')).toBeTruthy();
    expect(mockTitle).toBe('Auto-paused');
    expect(screen.getByText(/Auto-paused while you/)).toBeTruthy();
    act(() => {
      mockLive = { ...(mockLive as object), autoPaused: false };
    });
    await waitFor(() => expect(mockTitle).toBe('Running'), { timeout: 3000 });
  });

  it('6.28: Walk and the voice coach chosen on Start go to the run (goal, best pace); Off hides the details', async () => {
    mockVoice = { mode: 'off', every: 'km', timeEveryMin: 0 };
    const { unmount } = render(<RunScreen />);
    await screen.findByRole('button', { name: 'Start' });
    expect(screen.queryByRole('tab', { name: 'Every ½ km' })).toBeNull();
    fireEvent.press(screen.getByRole('tab', { name: 'Walk' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Updates + motivation' }));
    fireEvent.press(await screen.findByRole('tab', { name: 'Every ½ km' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Every 10 min' }));
    fireEvent.press(screen.getByRole('tab', { name: '5K' }));
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    expect(mockStart.mock.calls[0][2]).toEqual({
      activity: 'walk',
      coach: { mode: 'coach', every: 'half', timeEveryMin: 10, goalM: 5000, bestPaceS: null, activity: 'walk' },
    });
    unmount();
  });

  it('owner 14 Dec: motivation lines not approved → no "Updates + motivation", and a saved coach choice runs as Updates only', async () => {
    mockMotivation = false;
    mockVoice = { mode: 'coach', every: 'km', timeEveryMin: 0 };
    const { unmount } = render(<RunScreen />);
    await screen.findByRole('button', { name: 'Start' });
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Updates + motivation' })).toBeNull());
    expect(screen.queryByRole('tab', { name: '5K' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    expect((mockStart.mock.calls[0][2] as { coach: { mode: string; goalM: number | null } }).coach).toMatchObject({ mode: 'updates', goalM: null });
    unmount();
    mockMotivation = true;
    mockVoice = { mode: 'off', every: 'km', timeEveryMin: 0 };
  });

  it('6.28: Updates only sends no goal; a run uses the best tracked pace', async () => {
    mockVoice = { mode: 'updates', every: 'km', timeEveryMin: 5 };
    const { unmount } = render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    expect(mockStart.mock.calls[0][2]).toEqual({ activity: 'run', coach: { mode: 'updates', every: 'km', timeEveryMin: 5, goalM: null, bestPaceS: 330, activity: 'run' } });
    unmount();
    mockVoice = { mode: 'off', every: 'km', timeEveryMin: 0 };
  });

  it('6.28: Stop says the finish; the summary can change Run to Walk (calories again) and saves as a walk', async () => {
    mockLive = { distanceM: 5010, movingS: 1500, elapsedS: 1620, avgPaceSPerKm: 299, splits: [], route: [], autoPaused: false, paused: false };
    mockStop.mockReturnValue({ ...finished, activity_type: 'run' });
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Stop run' }));
    expect(mockCoachStop).toHaveBeenCalledWith(undefined, { distanceM: 5010, movingS: 1500, avgPaceSPerKm: 299 });
    fireEvent.press(await screen.findByRole('tab', { name: 'Walk' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Save walk' }));
    expect(mockKeep).toHaveBeenCalledWith(expect.objectContaining({ activity_type: 'walk', calories_est: 300 }));
  });

  it('live run: time, distance, pace; pause; stop → save uploads and opens the run', async () => {
    mockLive = { distanceM: 1234, movingS: 400, elapsedS: 420, avgPaceSPerKm: 324, splits: [], route: [], autoPaused: false, paused: false };
    mockStop.mockReturnValue(finished);
    mockSync.mockResolvedValue({ uploaded: 1, waiting: 0 });
    const alert = jest.spyOn(Alert, 'alert');
    mockLaunch = 'live';
    render(<RunScreen />);
    expect(await screen.findByText('1.23 km')).toBeTruthy();
    expect(screen.getByText('5:24 /km')).toBeTruthy();
    expect(screen.getByText('6:40')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
    // Message 2026-12-12-03: the confirmation is part of the screen, never an Android dialog.
    expect(screen.getByTestId('stop-confirm')).toBeTruthy();
    expect(screen.getByText('Stop this run?')).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => {
      mockLive = null;
    });
    expect(await screen.findByTestId('run-summary')).toBeTruthy();
    // Stats grid (owner 2026-12-12-03 §2d): calories as a normal stat with an ⓘ that explains the estimate.
    for (const label of ['Distance', 'Moving time', 'Total time', 'Avg pace', 'Avg speed', 'Calories']) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('410')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'About the calorie estimate' }));
    expect(screen.getByTestId('calories-info')).toHaveTextContent(/standard body weight/);
    fireEvent.press(screen.getByRole('button', { name: 'Save run' }));
    await waitFor(() => expect(mockKeep).toHaveBeenCalledWith(finished));
    expect(mockSync).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/runs/[id]', params: { id: 'r1', saved: '1' } });
  });

  it('IR13-03: a phone that is full: it says that the run is not saved, the summary stays, and Save works again', async () => {
    mockLive = { distanceM: 10, movingS: 5, elapsedS: 5, avgPaceSPerKm: null, splits: [], route: [], autoPaused: false, paused: false } as never;
    mockStop.mockReturnValue({ id: 'r1', started_at: 'a', ended_at: 'b', distance_m: 5200, moving_seconds: 1800, elapsed_seconds: 1900, avg_pace_sec_per_km: 346, splits: [], steps: null, calories_est: null, calories_basis: null, route_polyline: '', point_count: 0, event_id: null });
    mockKeep.mockImplementationOnce(() => { throw new Error('database or disk is full'); });
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => { mockLive = null; });
    fireEvent.press(await screen.findByRole('button', { name: 'Save run' }));
    expect(screen.getByText(/could not be saved on this phone/)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Save run' }));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/runs/[id]', params: { id: 'r1', saved: '1' } });
  });

  it('a slow or missing connection never holds the runner on the summary: saved on the phone, straight to the run', async () => {
    mockLive = { distanceM: 10, movingS: 5, elapsedS: 5, avgPaceSPerKm: null, splits: [], route: [], autoPaused: false, paused: false };
    mockStop.mockReturnValue(finished);
    mockSync.mockReturnValue(new Promise(() => undefined)); // the upload never answers
    mockLaunch = 'live';
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => {
      mockLive = null;
    });
    fireEvent.press(await screen.findByRole('button', { name: 'Save run' }));
    expect(mockKeep).toHaveBeenCalledWith(finished);
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/runs/[id]', params: { id: 'r1', saved: '1' } });
    // 21-09: a plain run never asks the Coach question and links nothing.
    expect(screen.queryByTestId('coach-summary-feel')).toBeNull();
    expect(mockLinkCoach).not.toHaveBeenCalled();
  });

  describe('IR12-02: a guided workout starts only when the pain pause is known', () => {
    const go = async () => act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Start' })); });
    beforeEach(() => chooseWorkout({ title: 'Tempo', workout: { steps: [] }, askFeel: true }));
    afterEach(() => chooseWorkout(undefined));
    it('asks once more right before the start, and starts', async () => {
      render(<RunScreen />);
      await go();
      expect(mockCheck).toHaveBeenCalledTimes(1);
      expect(mockStart).toHaveBeenCalledTimes(1);
    });
    it.each(['paused', 'failed', 'unreadable'])('%s right before the start: nothing starts', async (now) => {
      mockCheck.mockResolvedValue(now);
      render(<RunScreen />);
      await go();
      expect(mockCheck).toHaveBeenCalled();
      expect(mockStart).not.toHaveBeenCalled();
    });
    it.each([['not known yet', null, undefined], ['the read failed', null, 'failed'], ['not understood', null, 'unreadable']])('%s: Start waits; without the workout the run starts and nothing is asked', async (_, data, failed) => {
      mockCoachData = data;
      mockCoachFailed = failed;
      render(<RunScreen />);
      await go();
      expect(mockStart).not.toHaveBeenCalled();
      fireEvent.press(screen.getByRole('button', { name: 'Remove workout' }));
      await go();
      expect(mockStart).toHaveBeenCalledTimes(1);
      expect(mockCheck).not.toHaveBeenCalled();
      expect(mockCoachOn).toHaveBeenLastCalledWith(false);
    });
    it('paused for pain: the guided workout waits, an ordinary run starts', async () => {
      mockPaused = true;
      try {
        render(<RunScreen />);
        await go();
        expect(mockStart).not.toHaveBeenCalled();
        fireEvent.press(screen.getByRole('button', { name: 'Remove workout' }));
        await go();
        expect(mockStart).toHaveBeenCalledTimes(1);
      } finally {
        mockPaused = false;
      }
    });
  });

  it('21-09: a Coach session asks "How did that feel?" on the summary and links the saved outing to its session', async () => {
    mockLive = { distanceM: 2000, movingS: 1200, elapsedS: 1200, avgPaceSPerKm: 600, splits: [], route: [], autoPaused: false, paused: false };
    mockGuided = { title: 'Coach', workout: { steps: [] }, coach: { date: '2027-01-04' } };
    mockStop.mockReturnValue(finished);
    mockKeep.mockReturnValue({ coachDate: '2027-01-04' });
    mockLaunch = 'live';
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => {
      mockLive = null;
    });
    expect(await screen.findByTestId('coach-summary-feel')).toBeTruthy();
    expect(screen.getByText('How did that feel?')).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Manageable' }));
    fireEvent.press(screen.getByRole('button', { name: 'Save run' }));
    expect(mockLinkCoach).toHaveBeenCalledWith('alice', '2027-01-04', 'r1', 'manageable');
  });

  it('21-09: the feel answer is optional; "Pain or unwell" shows the stop message', async () => {
    mockLive = { distanceM: 2000, movingS: 1200, elapsedS: 1200, avgPaceSPerKm: 600, splits: [], route: [], autoPaused: false, paused: false };
    mockGuided = { title: 'Coach', workout: { steps: [] }, coach: { date: '2027-01-04' } };
    mockStop.mockReturnValue(finished);
    mockKeep.mockReturnValue({ coachDate: '2027-01-04' });
    mockLaunch = 'live';
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => {
      mockLive = null;
    });
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Pain or unwell' }));
    expect(screen.getByText(/call 811 \(or 990\)/)).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Pain or unwell' }));
    fireEvent.press(screen.getByRole('button', { name: 'Save run' }));
    expect(mockLinkCoach).toHaveBeenCalledWith('alice', '2027-01-04', 'r1', undefined);
  });

  it.each(['Save run', 'Discard'])('FA-01: a focus or library outing asks how it felt; pain pauses the plans (%s)', async (end) => {
    mockLive = { distanceM: 2000, movingS: 1200, elapsedS: 1200, avgPaceSPerKm: 600, splits: [], route: [], autoPaused: false, paused: false };
    mockGuided = { title: 'Easy run · level 1', workout: { steps: [] }, askFeel: true };
    mockStop.mockReturnValue(finished);
    mockKeep.mockReturnValue({});
    mockLaunch = 'live';
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Stop run' }));
    act(() => {
      mockLive = null;
    });
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Pain or unwell' }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => b?.find((x) => x.text === 'Discard')?.onPress?.());
    fireEvent.press(screen.getByRole('button', { name: end }));
    alert.mockRestore();
    expect(mockPain).toHaveBeenCalledWith('alice');
    expect(mockLinkCoach).not.toHaveBeenCalled();
  });
  it('21-09: a guided session shows what to do now and next in plain words', async () => {
    mockLive = { distanceM: 200, movingS: 120, elapsedS: 120, avgPaceSPerKm: 600, splits: [], route: [], autoPaused: false, paused: false };
    mockGuided = { title: 'Coach · Mon 4 Jan', coach: { date: '2027-01-04' }, workout: {
      steps: [{ type: 'warm-up', durationS: 300 }, { type: 'run', durationS: 90 }, { type: 'cool-down', durationS: 300 }],
      state: { index: 0, start: { seconds: 0, metres: 0 }, last: { seconds: 120, metres: 200 }, halfway: false, countdown: false } } };
    mockLaunch = 'live';
    render(<RunScreen />);
    expect(await screen.findByText('Now: Warm-up walk · 5 min (step 1 of 3)')).toBeTruthy();
    expect(screen.getByText('Next: Run · 1:30 min')).toBeTruthy();
  });

  it('Stop → Keep running: the run carries on and nothing is stopped', async () => {
    mockLive = { distanceM: 500, movingS: 200, elapsedS: 200, avgPaceSPerKm: 400, splits: [], route: [], autoPaused: false, paused: false };
    mockLaunch = 'live';
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    fireEvent.press(screen.getByRole('button', { name: 'Keep running' }));
    expect(screen.queryByTestId('stop-confirm')).toBeNull();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    expect(mockStop).not.toHaveBeenCalled();
  });

  it('watchdog (B5.6 emulator check): a live run with no fix for a minute shows the unfinished prompt; Continue recording restarts it', async () => {
    jest.useFakeTimers();
    mockLaunch = 'live';
    mockLive = { distanceM: 590, movingS: 204, elapsedS: 204, avgPaceSPerKm: 345, splits: [], route: [], autoPaused: false, paused: false };
    mockUnfinished = { distanceM: 590, movingS: 204, elapsedS: 204, avgPaceSPerKm: 345, splits: [], route: [], endedAt: Date.now() - 61_000 };
    mockContinue.mockResolvedValue(true);
    render(<RunScreen />);
    expect(await screen.findByText('0.59 km')).toBeTruthy();
    act(() => {
      mockStalled = true;
      jest.advanceTimersByTime(1100);
    });
    expect(await screen.findByTestId('run-unfinished')).toBeTruthy();
    expect(screen.getByText(/or the phone lost GPS/)).toBeTruthy();
    act(() => {
      mockStalled = false;
    });
    fireEvent.press(screen.getByRole('button', { name: 'Continue recording' }));
    await waitFor(() => expect(mockContinue).toHaveBeenCalled());
    expect(await screen.findByText('0.59 km')).toBeTruthy();
    expect(screen.queryByTestId('run-unfinished')).toBeNull();
    jest.useRealTimers();
  });

  it('entitlement check (feature.tracker, Phase 7): no tracker if the plan does not include it', () => {
    mockAllowed = false;
    render(<RunScreen />);
    expect(screen.getByText('The run tracker is not included in your plan.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('T-5: the run screen says how long there was no position, with the setting that keeps it recording', async () => {
    mockLive = { distanceM: 1234, movingS: 400, elapsedS: 1860, missingS: 1440, avgPaceSPerKm: 324, splits: [], route: [], autoPaused: false, paused: false };
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    render(<RunScreen />);
    expect(await screen.findByTestId('missing-time')).toHaveTextContent('No position for 24 min. Distance may be too short.');
    expect(screen.getByTestId('missing-help')).toHaveTextContent(/stopping RunLime in the background\. Tap “Open RunLime’s phone settings”.*Unrestricted/);
    expect(screen.getByTestId('missing-help')).not.toHaveTextContent(/Xiaomi|Autostart/i);
    // Emulator run 51411382205: with the help above the map, Stop slid under the Emergency bar and "Stop run" out of view.
    const order = () => JSON.stringify(screen.toJSON());
    expect(order().indexOf('missing-help')).toBeGreaterThan(order().indexOf('"Stop"'));
    const tall = (mockMap.mock.calls.at(-1)![0] as { height: number }).height;
    fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('button', { name: 'Stop run' })).toBeTruthy();
    expect((mockMap.mock.calls.at(-1)![0] as { height: number }).height).toBeLessThanOrEqual(tall - 100);
    os.restore();
  });

  it('battery tip on the Start screen: lock is fine, no swipe-away, the standard Android step, and a settings link (B5.6; every phone, owner 25 Dec 2026)', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    render(<RunScreen />);
    expect(screen.getByText(/Don't swipe RunLime away while recording/)).toBeTruthy();
    expect(screen.getByText(/your phone may be saving battery\. Tap “Open RunLime’s phone settings”.*Unrestricted/)).toBeTruthy();
    expect(screen.queryByText(/Xiaomi|autostart/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Open RunLime’s phone settings' })).toBeTruthy();
    os.restore();
  });

  it('unfinished run after the app was closed: shows distance and time up to the last point; Save keeps it (B5.6)', async () => {
    mockLaunch = 'unfinished';
    mockUnfinished = { distanceM: 2345, movingS: 754, elapsedS: 800, avgPaceSPerKm: 321, splits: [], route: [], autoPaused: false, paused: false, endedAt: Date.parse('2026-12-11T10:15:00Z'), lastFixAt: null, gaps: [] };
    mockFinishUnfinished.mockReturnValue(finished);
    mockSync.mockResolvedValue({ uploaded: 1, waiting: 0 });
    render(<RunScreen />);
    expect(await screen.findByTestId('run-unfinished')).toBeTruthy();
    expect(screen.getByText('You have an unfinished run')).toBeTruthy();
    expect(screen.getByText('2.35 km · 12:34')).toBeTruthy();
    expect(screen.getByText(/Recording stopped at .*Distance and time are up to that point\./)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockKeep).toHaveBeenCalledWith(finished));
    expect(mockFinishUnfinished).toHaveBeenCalledWith(null);
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/runs/[id]', params: { id: 'r1', saved: '1' } });
  });

  it('unfinished run: Discard asks first, then deletes it and shows Start', async () => {
    mockLaunch = 'unfinished';
    mockUnfinished = { distanceM: 100, movingS: 30, elapsedS: 30, avgPaceSPerKm: null, splits: [], route: [], autoPaused: false, paused: false, endedAt: Date.now(), lastFixAt: null, gaps: [] };
    mockDiscard.mockImplementation(() => {
      mockUnfinished = null;
    });
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.text === 'Discard')?.onPress?.());
    render(<RunScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Discard' }));
    expect(mockDiscard).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy();
    expect(mockKeep).not.toHaveBeenCalled();
  });

  it('an unsaved run blocks a new start instead of being wiped', async () => {
    mockStart.mockResolvedValue({ ok: false, reason: 'unfinished' });
    render(<RunScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    act(() => {
      mockUnfinished = { distanceM: 100, movingS: 30, elapsedS: 30, avgPaceSPerKm: null, splits: [], route: [], autoPaused: false, paused: false, endedAt: Date.now(), lastFixAt: null, gaps: [] };
    });
    expect(await screen.findByTestId('run-unfinished')).toBeTruthy();
  });

  it('checked in to a race today: Start offers "Link this run to [race]", on by default (owner A5.2)', async () => {
    mockRace = { eventId: 'e1', name: 'Savannah 5K' };
    render(<RunScreen />);
    await waitFor(() => expect(screen.getByLabelText('Link this run to Savannah 5K').props.value).toBe(true));
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalledWith(true, mockRace, expect.anything()));
  });

  it('switching the link off starts an unlinked run; no race checked in: no switch', async () => {
    mockRace = { eventId: 'e1', name: 'Savannah 5K' };
    const { unmount } = render(<RunScreen />);
    fireEvent(await screen.findByLabelText('Link this run to Savannah 5K'), 'valueChange', false);
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalledWith(true, null, expect.anything()));
    unmount();
    mockRace = null;
    render(<RunScreen />);
    await waitFor(() => expect(screen.queryByText(/Link this run/)).toBeNull());
  });
});
