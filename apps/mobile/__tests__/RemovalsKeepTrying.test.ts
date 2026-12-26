import { accountLeaves, onlyAccount } from '@/lib/accountData';
import { coachOnPhone, emptyCoach, loadCoach, saveCoach } from '@/lib/coachStore';
import { keepProfile, keptProfile } from '@/lib/keptProfile';
import { loadPlan, plansOnPhone, savedPlan, writePlan } from '@/lib/planStore';
import { getWeightKg, setWeightKg } from '@/lib/runPrefs';

// IR13-04 (independent review, 26 Dec 2026): "Remove plan" that fails is tried until it is done, whoever is signed in; the old plan
// does not show meanwhile, and what is new is never removed for it. The real stores run here.
const mockSecure = new Map<string, string>();
let mockBroken: RegExp | null = null;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => { if (mockBroken?.test(k)) throw new Error('keystore'); mockSecure.delete(k); },
}));
const mockKept = new Map<string, unknown>();
jest.mock('@/lib/runDb', () => ({ getKept: (k: string) => mockKept.get(k) ?? null, setKept: (k: string, v: unknown) => void (v === null ? mockKept.delete(k) : mockKept.set(k, v)), localRuns: () => [] }));
jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles'));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
let mockSensorFails = false;
const mockSensor = jest.fn();
jest.mock('@/lib/stepSensor', () => ({ stopSensor: async () => { mockSensor(); if (mockSensorFails) throw new Error('sensor'); } }));
jest.mock('@/lib/emergency', () => ({ forgetRaceEmergency: async () => undefined }));
jest.mock('@/lib/coachWeather', () => ({ forgetRain: async () => undefined }));

const race = savedPlan.parse({ today: '2027-03-03', level: 'beginner', runsPerWeek: 3, distanceKm: 5 });
const PLANS = /coach|training/;
beforeEach(async () => {
  mockSecure.clear();
  mockKept.clear();
  mockBroken = null;
  mockSensorFails = false;
  mockSensor.mockClear();
  await onlyAccount('alice');
  await saveCoach('alice', { ...emptyCoach(), firstDay: '2027-03-01' });
  await writePlan('alice', 'race', race);
});
const nothingLeft = () => expect([...mockSecure.keys()].filter((k) => PLANS.test(k))).toEqual([]);

it('Remove: fails at the sign-out, at the next opening and at the next sign-in; the old plan never shows, and it goes as soon as the phone allows it', async () => {
  mockBroken = PLANS;
  expect(await accountLeaves('alice', false)).toBe(false);
  await onlyAccount(null);
  await onlyAccount('alice');
  await expect(loadCoach('alice')).rejects.toThrow();
  await expect(loadPlan('alice', 'race')).rejects.toThrow();
  mockBroken = null;
  await onlyAccount('alice'); // the next opening
  nothingLeft();
  expect((await loadCoach('alice')).firstDay).toBeUndefined();
  expect(await plansOnPhone('alice')).toBe(false);
});
it('the screens themselves try too: Try again is enough, and a new plan made after that stays', async () => {
  mockBroken = PLANS;
  await accountLeaves('alice', false);
  await onlyAccount('alice');
  mockBroken = null;
  expect((await loadCoach('alice')).firstDay).toBeUndefined();
  await saveCoach('alice', { ...emptyCoach(), firstDay: '2027-04-01' });
  await writePlan('alice', 'new', race);
  await onlyAccount('alice');
  await onlyAccount('bob');
  await onlyAccount('alice');
  expect((await loadCoach('alice')).firstDay).toBe('2027-04-01');
  expect(await loadPlan('alice', 'race')).toBeUndefined();
  expect(await loadPlan('alice', 'new')).toEqual(race);
});
it('another account is signed in: it is tried then too', async () => {
  mockBroken = PLANS;
  await accountLeaves('alice', false);
  await onlyAccount('bob');
  await onlyAccount('bob');
  mockBroken = null;
  await onlyAccount('bob');
  nothingLeft();
});
it('Keep: the plan stays and shows; the rest that could not go is tried until it is gone, also after the same account came back', async () => {
  mockSensorFails = true;
  expect(await accountLeaves('alice', true)).toBe(false);
  await onlyAccount('alice');
  await onlyAccount('alice');
  expect(mockSensor).toHaveBeenCalledTimes(3);
  mockSensorFails = false;
  await onlyAccount('alice');
  await onlyAccount('alice');
  expect(mockSensor).toHaveBeenCalledTimes(4);
  expect((await loadCoach('alice')).firstDay).toBe('2027-03-01');
  expect(await loadPlan('alice', 'race')).toEqual(race);
});
it('Keep after an old Remove that still has not worked: the old plan goes all the same', async () => {
  mockBroken = PLANS;
  await accountLeaves('alice', false);
  await onlyAccount('alice');
  await expect(coachOnPhone('alice')).rejects.toThrow(); // the sign-out asks then
  expect(await accountLeaves('alice', true)).toBe(false);
  mockBroken = null;
  await onlyAccount(null);
  nothingLeft();
});
it('what the account entered or read again since is not removed with the old copy', async () => {
  const profile = { id: 'alice', display_name: 'Alice', nickname: null, home_region_id: 'pos', account_privacy: 'private' as const, runner_level: null, avatar_path: null, show_attendance_to_clubs: false };
  await keepProfile(profile);
  mockBroken = /profile/i;
  mockSensorFails = true;
  await accountLeaves('alice', true);
  await onlyAccount('alice');
  await keepProfile(profile); // the server answered
  await setWeightKg('alice', 82);
  mockBroken = null;
  await onlyAccount('alice');
  expect(await keptProfile('alice')).toEqual(profile); // opens without a connection (B12-3)
  expect(await getWeightKg('alice')).toBe(82);
});
