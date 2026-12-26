import { disk } from '../test-utils/fakeFiles';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { coachRules, day, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import {
  advance, beginPlan, clearCoach, emptyCoach, loadCoach, recordFeel, recordWeek, resumeCoach, saveCoach, thisWeek, weekOf,
  type CoachData,
} from '@/lib/coachStore';
import { writePlan, savedPlan } from '@/lib/planStore';

// Personal Coach v1 (owner message 2026-12-21-06, map C-23).
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
let mockSettings: Record<string, unknown> = { 'coach.enabled': true, 'premium.enabled': false };
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => mockSettings }));
// Any use of the network client by Coach fails the privacy test below.
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
const mockShare = jest.fn(async () => undefined);
jest.mock('expo-sharing', () => ({ shareAsync: (...a: unknown[]) => mockShare(...(a as [])) }));
jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles'));

const fetchSpy = jest.spyOn(globalThis, 'fetch');
const setup = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false, ...over });
const MONDAY = day.parse('2027-01-04');
const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-01-04T10:00:00Z' } });

beforeEach(() => {
  mockStore.clear();
  disk.clear();
  mockSettings = { 'coach.enabled': true, 'premium.enabled': false };
  jest.clearAllMocks();
});
afterAll(() => {
  // No Coach code path may reach the network (2026-12-21-06 §4).
  expect(mockNetwork).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
});

describe('Coach data on the phone', () => {
  it('closes finished weeks: a completed manageable week moves on, a missed session repeats', () => {
    let d = beginPlan(accepted(), setup(), MONDAY);
    expect(d.start).toBe('2027-01-04');
    const first = thisWeek(d, MONDAY)!;
    for (const s of first.sessions) d = recordFeel(d, iso(MONDAY + s.day), 'manageable');
    d = advance(d, MONDAY + 7);
    expect([d.state!.week, d.state!.stage, d.notes]).toEqual([2, 2, ['stageUp']]);
    d = recordFeel(d, iso(MONDAY + 7), 'easy');
    d = advance(d, MONDAY + 14);
    expect(d.notes).toEqual(['repeat']);
    expect(thisWeek(d, MONDAY + 14)!.weeklyMinutes).toBe(thisWeek(d, MONDAY + 7)!.weeklyMinutes);
  });
  it('7 days off steps back; 14 days off asks the level again', () => {
    let d = beginPlan(accepted(), setup(), MONDAY);
    for (const s of thisWeek(d, MONDAY)!.sessions) d = recordFeel(d, iso(MONDAY + s.day), 'easy');
    d = advance(d, MONDAY + 7);
    const back = advance(d, MONDAY + 14);
    expect(back.notes).toEqual(['stepBack']);
    const gone = advance(d, MONDAY + 21);
    expect(gone.state!.status).toBe('restart');
  });
  it('"pain or unwell" pauses Coach at once; resuming starts one week back, this week', () => {
    let d = beginPlan(accepted(), setup(), MONDAY);
    d = recordFeel(d, iso(MONDAY), 'pain');
    expect(d.state!.status).toBe('paused');
    expect(advance(d, MONDAY + 21).state!.status).toBe('paused');
    const r = resumeCoach(d, MONDAY + 21);
    expect([r.state!.status, r.state!.week]).toEqual(['active', weekOf(d, MONDAY + 21)]);
    expect(recordWeek(beginPlan(accepted(), setup(), MONDAY), 1, 'pain', undefined).state!.status).toBe('paused');
  });
  it('stores one encrypted entry per account and deletes it', async () => {
    await saveCoach('alice', recordWeek(beginPlan(accepted(), setup({ weightKg: 90 }), MONDAY), 1, 'easy', 89.5));
    expect([...mockStore.keys()].every(k => k.startsWith('coach.v1.alice'))).toBe(true);
    expect((await loadCoach('alice')).weights).toEqual({ 1: 89.5 });
    expect((await loadCoach('bob')).setup).toBeUndefined();
    await clearCoach('alice');
    expect(mockStore.size).toBe(0);
  });
});

async function openFresh() {
  render(<CoachScreen />);
  expect(await screen.findByTestId('coach-first-open')).toBeTruthy();
}
async function acceptCaveat() {
  await openFresh();
  expect(screen.getByText(coachRules.wording.caveat)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.queryByTestId('coach-setup')).toBeNull();
  fireEvent.press(screen.getByTestId('coach-caveat-tick'));
  fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByTestId('coach-setup')).toBeTruthy();
}
function answer(yes: string[] = []) {
  fireEvent.press(screen.getByText(coachRules.goals.lose_weight.name));
  fireEvent.press(screen.getByText('I can walk for 30 minutes'));
  fireEvent.changeText(screen.getByLabelText('Weight (kg)'), '96');
  coachRules.readiness.forEach((q, i) => fireEvent.press(screen.getAllByRole('checkbox', { name: yes.includes(q.id) ? 'Yes' : 'No' })[i]!));
}

describe('Coach screen', () => {
  it('first open: the caveat must be accepted (version and date stored); then set-up', async () => {
    await acceptCaveat();
    await waitFor(async () => expect((await loadCoach('alice')).caveat?.version).toBe(coachRules.wording.caveatVersion));
    expect(screen.getByTestId('coach-caveat-line')).toBeTruthy();
    expect(screen.getByText(coachRules.wording.privacy)).toBeTruthy();
  });
  it('requires the goal, level and every health answer; any yes needs the doctor tick', async () => {
    await acceptCaveat();
    fireEvent.press(screen.getByRole('button', { name: 'Make my plan' }));
    expect(screen.getByText('Choose a goal.')).toBeTruthy();
    answer(['pregnant']);
    fireEvent.press(screen.getByRole('button', { name: 'Make my plan' }));
    expect(await screen.findByText(coachRules.wording.doctorTitle)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('coach-plan')).toBeNull();
    fireEvent.press(screen.getByTestId('coach-doctor-tick'));
    const setupScreen = screen.getByTestId('coach');
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByTestId('coach-plan')).toBeTruthy();
    // The plan opens at the top: a new screen, not the set-up form's scroll position (emulator run 50824541482).
    expect(screen.getByTestId('coach')).not.toBe(setupScreen);
    expect(screen.getByText(coachRules.wording.everyScreen)).toBeTruthy();
    expect(screen.getByText(/Week 1 of 13 · Lose weight through activity/)).toBeTruthy();
    expect(screen.getByText(/kcal this week \(estimate\)/)).toBeTruthy();
    expect(screen.getByText(coachRules.wording.paceGuide)).toBeTruthy();
    const saved = await loadCoach('alice');
    expect([saved.setup?.weightKg, saved.setup?.acceptedRisk, saved.setup?.readiness.pregnant]).toEqual([96, true, true]);
    expect(saved.setup?.paceKg).toBe(0.5); // 21-11 §4: the default pace when none is chosen
  });
  it('after an outing asks how it felt; "pain or unwell" pauses with the 811 message', async () => {
    const d = beginPlan(accepted(), setup({ days: 6 }));
    await saveCoach('alice', d);
    render(<CoachScreen />);
    const did = await screen.findAllByRole('button', { name: 'I did this' });
    fireEvent.press(did[0]!);
    expect(screen.getByText(coachRules.wording.feelQuestion)).toBeTruthy();
    fireEvent.press(screen.getAllByRole('checkbox', { name: 'Pain or unwell' })[0]!);
    expect(await screen.findByText(coachRules.wording.pain)).toBeTruthy();
    expect(coachRules.wording.pain).toContain('811');
    await waitFor(async () => expect((await loadCoach('alice')).state?.status).toBe('paused'));
    jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, buttons) => buttons?.find(b => b.text === 'Resume')?.onPress?.());
    fireEvent.press(screen.getByRole('button', { name: 'Resume Coach' }));
    await waitFor(async () => expect((await loadCoach('alice')).state?.status).toBe('active'));
  });
  it('B12-2: a race plan of the old screen does not hold the Coach plan back', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup()));
    await writePlan('alice', 'plan.alice.race.2099-01-01', savedPlan.parse({ today: '2098-12-01', level: 'beginner', runsPerWeek: 2, distanceKm: 5 }));
    render(<CoachScreen />);
    expect(await screen.findByText('Your 5 km race plan for 1 January 2099')).toBeTruthy();
    expect(screen.getByTestId('coach-plan')).toBeTruthy();
  });
  it('First 5K links to the existing plans', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup({ goal: 'train_for_event' })));
    render(<CoachScreen />);
    expect(await screen.findByText(coachRules.wording.linked)).toBeTruthy();
    fireEvent.press(screen.getByText('First 5K and training'));
    expect(mockPush).toHaveBeenCalledWith('/training');
  });
  it('the weekly check-in keeps an optional weight on the phone and shows the trend only here', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup({ goal: 'lose_weight', weightKg: 100 })));
    render(<CoachScreen />);
    fireEvent.changeText(await screen.findByLabelText(/Optional: your weight this week/), '99.2');
    fireEvent.press(screen.getByRole('button', { name: 'Save check-in' }));
    expect(await screen.findByText('Week 1: 99.2 kg')).toBeTruthy();
    expect((await loadCoach('alice')).weights).toEqual({ 1: 99.2 });
  });
  it('exports a file on the phone and deletes everything on request', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup({ weightKg: 80 })));
    render(<CoachScreen />);
    fireEvent.press(await screen.findByText('Export my Coach data (file on this phone)'));
    await waitFor(() => expect(mockShare).toHaveBeenCalled());
    expect(disk.get('file:///cache/runlime-share/runlime-coach.json')).toContain('"weightKg": 80');
    jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, buttons) => buttons?.find(b => b.text === 'Delete')?.onPress?.());
    fireEvent.press(screen.getByText('Delete my Coach data'));
    await waitFor(() => expect(mockStore.size).toBe(0));
    expect(await screen.findByTestId('coach-first-open')).toBeTruthy();
  });
  it('FA-12: the export leaves no copy when sharing fails', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup({ weightKg: 80 })));
    mockShare.mockRejectedValueOnce(new Error('no app'));
    render(<CoachScreen />);
    fireEvent.press(await screen.findByText('Export my Coach data (file on this phone)'));
    expect(await screen.findByText('Could not prepare the file. Please try again.')).toBeTruthy();
    expect(disk.size).toBe(0);
  });
  it('FA-09: a deletion that fails says so and keeps showing the plan', async () => {
    await saveCoach('alice', beginPlan(accepted(), setup({ weightKg: 80 })));
    render(<CoachScreen />);
    const row = await screen.findByText('Delete my Coach data');
    jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, buttons) => buttons?.find(b => b.text === 'Delete')?.onPress?.());
    const del = jest.spyOn(mockStore, 'delete').mockImplementation(() => { throw new Error('keystore'); });
    fireEvent.press(row);
    expect(await screen.findByText(/could not be deleted/)).toBeTruthy();
    expect(screen.queryByTestId('coach-first-open')).toBeNull();
    del.mockRestore();
  });
  it('switched off: Coach says so and shows no plan', async () => {
    mockSettings = { 'coach.enabled': false };
    render(<CoachScreen />);
    expect(await screen.findByText('Coach is switched off at the moment.')).toBeTruthy();
  });
  it('pilot: labelled "Premium (free during the pilot)"', async () => {
    mockSettings = { 'coach.enabled': true, 'premium.enabled': false, 'premium.features.coach': 'premium' };
    render(<CoachScreen />);
    expect(await screen.findByText('Premium (free during the pilot)')).toBeTruthy();
  });
});

describe('Coach privacy (2026-12-21-06 §4)', () => {
  const root = join(__dirname, '..');
  const read = (p: string) => readFileSync(join(root, p), 'utf8');
  it('Coach code never imports the network client, crash reporting, usage counts, notifications or logs', () => {
    for (const file of ['src/lib/coachStore.ts', 'app/(app)/coach.tsx']) {
      const text = read(file);
      expect(text).not.toMatch(/lib\/(supabase|usage|edgeFunctions|http|push|notifications|liveAlerts)|sentry|expo-notifications|console\./i);
    }
  });
  it('the weather lookup (21-16 §2) is its own file: it never reads the Coach store and sends only a rough position', () => {
    const text = read('src/lib/coachWeather.ts');
    expect(text).not.toMatch(/coachStore|loadCoach|SecureStore|lib\/(usage|edgeFunctions|http|push|liveAlerts)|sentry|console\./i);
    expect(text).toMatch(/fetch\(weatherUrl\(place\)/);
    expect(text).toMatch(/getForegroundPermissionsAsync/);
    expect(text).not.toMatch(/requestForegroundPermissionsAsync|requestBackgroundPermissionsAsync/);
    // The only supabase use: the public list of home areas (no personal data sent).
    expect(text.match(/supabase\.from\('([a-z_]+)'\)/g)).toEqual(["supabase.from('regions')"]);
  });
  it('Coach data is kept in SecureStore, which the build excludes from device backup', () => {
    expect(read('src/lib/coachStore.ts')).toMatch(/createChunkedStorage\(SecureStore\)/);
    const config = read('app.config.ts');
    expect(config).toMatch(/'expo-secure-store',/);
    expect(config).not.toMatch(/configureAndroidBackup|fullBackupContent|dataExtractionRules/);
  });
  it('Coach data is deleted on sign-out unless the person chose to keep it (Q25), and always on account deletion', () => {
    expect(read('src/state/session.tsx')).toMatch(/accountLeaves\(session\.user\.id, keepPlan === true\)/);
    expect(read('src/lib/accountData.ts')).toMatch(/keepPlan \? \[\] : \[clearCoach\(user\), clearPlans\(user\)\]\), forgetProfile\(user\), setWeightKg\(user, null\), forgetSteps\(user\)/);
    expect(read('app/(app)/delete-account.tsx')).toMatch(/await signOut\(\)/);
  });
  it('Coach answers and weights never reach the server-side usage or export code', () => {
    for (const file of ['src/lib/usage.ts', 'src/lib/runSync.ts', 'app/(app)/your-data.tsx']) expect(read(file)).not.toMatch(/coach/i);
  });
});
