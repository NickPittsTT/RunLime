// Owner message 2026-12-21-09 §1 (map C-33): a Coach session's cues are spoken and vibrate from the run's location task
// (so they work with the screen locked), even with spoken updates turned off.
import { coachRules, sessionWorkout, type Session } from '@runlime/shared/training';

jest.mock('@/lib/config', () => ({ config: { webUrl: '' } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.spyOn(console, 'warn').mockImplementation(() => undefined);
jest.mock('@/lib/planStore', () => ({ linkRun: jest.fn() }));
jest.mock('@/lib/livePosition', () => ({ sendPosition: jest.fn(async () => undefined), stopSharing: jest.fn(async () => undefined) }));
jest.mock('expo-location', () => ({ Accuracy: { High: 4 }, ActivityType: { Fitness: 3 } }));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_k: string, f: unknown) => f }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'background' } }));
let mockState: Record<string, unknown> | null = null;
const mockPoints: { t: number; lat: number; lng: number; acc: number }[] = [];
jest.mock('@/lib/runDb', () => ({
  getState: () => mockState,
  setState: (_k: string, v: Record<string, unknown> | null) => { mockState = v; },
  activePoints: () => mockPoints,
  appendPoints: (p: typeof mockPoints) => void mockPoints.push(...p),
  clearActive: jest.fn(), saveRun: jest.fn(), localRuns: () => [], NOT_LINKED: 'none',
}));
const mockCue = jest.fn();
const mockFixes = jest.fn(async () => null);
jest.mock('@/lib/voiceCoach', () => ({
  sessionCue: (...a: unknown[]) => mockCue(...a), coachOnFixes: (...a: unknown[]) => mockFixes(...(a as [])),
  quietCoach: jest.fn(), resetCoach: jest.fn(),
}));

// eslint-disable-next-line import/first
import '@/lib/tracker';
// eslint-disable-next-line import/first
import * as TaskManager from 'expo-task-manager';
type Task = (b: { data: unknown; error: unknown }) => Promise<void>;

const session: Session = {
  day: 0, minutes: 8, kind: 'walk_run', long: false, easyDay: false, runSeconds: 60, walkSeconds: 60, repeats: 1,
  extraRunSeconds: 0, kcal: 0, text: 'test',
};
// Walking north at 2 m/s with one fix every 2 s, for `seconds`.
const T0 = Date.parse('2027-01-04T15:00:00Z');
async function move(seconds: number, from = 0) {
  const task = (TaskManager.defineTask as jest.Mock).mock.calls[0]![1] as Task;
  for (let t = from; t <= from + seconds; t += 2) {
    jest.setSystemTime(T0 + t * 1000);
    await task({ data: { locations: [{ timestamp: T0 + t * 1000, coords: { latitude: 10.6 + (t * 2) / 111_195, longitude: -61.5, accuracy: 5 } }] }, error: null });
  }
}
beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] });
});
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockCue.mockClear();
  mockFixes.mockClear();
  mockPoints.length = 0;
});

it('voice updates off: every Coach cue is still spoken and vibrates, in order', async () => {
  const w = sessionWorkout({ ...session, minutes: 8 });
  mockState = { id: 'r1', startedAt: T0, pauses: [], pausedSince: null, autoPause: false,
    coach: { mode: 'off', every: 'km', timeEveryMin: 0 }, guided: { title: 'Coach', workout: w, coach: { date: '2027-01-04' } } };
  await move(8 * 60 + 4);
  const said = mockCue.mock.calls.map(c => c[0]);
  const c = coachRules.wording.cues;
  expect(said[0]).toBe(c['warm-up']);
  expect(said).toContain(c.run);
  expect(said).toContain(c.walk);
  expect(said.some(t => t.includes(c.halfway))).toBe(true);
  expect(said).toContain(c['cool-down']);
  expect(said.at(-1)).toBe(c.complete);
  expect(said.indexOf(c.run)).toBeLessThan(said.indexOf(c.walk));
  expect(mockCue.mock.calls.every(call => call[1] === coachRules.guided.vibrateMs)).toBe(true);
  expect(mockFixes).not.toHaveBeenCalled();
});

it('voice updates on: Coach cues still come from the session; the spoken updates carry on without the cue text', async () => {
  mockState = { id: 'r2', startedAt: T0, pauses: [], pausedSince: null, autoPause: false,
    coach: { mode: 'updates', every: 'km', timeEveryMin: 0 }, guided: { title: 'Coach', workout: sessionWorkout(session), coach: { date: '2027-01-04' } } };
  await move(20);
  expect(mockCue).toHaveBeenCalledWith(coachRules.wording.cues['warm-up'], coachRules.guided.vibrateMs);
  expect(mockFixes).toHaveBeenCalled();
  expect(mockFixes.mock.calls.every(call => (call as unknown[]).length === 4)).toBe(true);
});

it('older guided plans (no Coach link) never vibrate and stay silent with voice off', async () => {
  mockState = { id: 'r3', startedAt: T0, pauses: [], pausedSince: null, autoPause: false,
    coach: { mode: 'off', every: 'km', timeEveryMin: 0 }, guided: { title: 'Plan', workout: { steps: [{ type: 'run', durationS: 30 }] } } };
  await move(40);
  expect(mockCue).not.toHaveBeenCalled();
});
