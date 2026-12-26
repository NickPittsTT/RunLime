import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountLeaves, onlyAccount } from '@/lib/accountData';
import { keepProfile, keptProfile } from '@/lib/keptProfile';
import { getWeightKg, setWeightKg } from '@/lib/runPrefs';

// FA-09: a shared phone never shows one account's private data to the next, however the first one's session ended.
const mockSecure = new Map<string, string>();
let mockBroken: RegExp | null = null;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => {
    if (mockBroken?.test(k)) throw new Error('keystore');
    mockSecure.delete(k);
  },
}));
const mockKept = new Map<string, unknown>();
jest.mock('@/lib/runDb', () => ({
  getKept: (k: string) => mockKept.get(k) ?? null,
  setKept: (k: string, v: unknown) => void (v === null ? mockKept.delete(k) : mockKept.set(k, v)),
}));
jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles'));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
const mockStop = jest.fn(async (_o: string) => undefined);
jest.mock('@/lib/stepSensor', () => ({ stopSensor: (o: string) => mockStop(o) }));
const mockCoach = jest.fn(async (_u: string) => undefined);
jest.mock('@/lib/coachStore', () => ({ clearCoach: (u: string) => mockCoach(u) }));
const mockPlans = jest.fn(async (_u: string) => undefined);
jest.mock('@/lib/planStore', () => ({ clearPlans: (u: string) => mockPlans(u) }));
const mockRace = jest.fn(async () => undefined);
jest.mock('@/lib/emergency', () => ({ forgetRaceEmergency: () => mockRace() }));
const mockRain = jest.fn(async () => undefined);
jest.mock('@/lib/coachWeather', () => ({ forgetRain: () => mockRain() }));

const OLD = 'runlime.weightKg.v1';
beforeEach(async () => {
  mockSecure.clear();
  mockKept.clear();
  mockBroken = null;
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('another account signing in after an expired sign-in: the first one’s data goes, but nobody asked about Coach and race plans, so those stay locked to it (Q25)', async () => {
  await onlyAccount('alice');
  await setWeightKg('alice', 80);
  await onlyAccount(null); // expired: kept for the same person
  expect(mockCoach).not.toHaveBeenCalled();
  expect(await getWeightKg('alice')).toBe(80);
  await onlyAccount('alice');
  expect(mockCoach).not.toHaveBeenCalled();
  await onlyAccount('bob');
  expect(mockStop.mock.calls).toEqual([['alice']]);
  for (const clear of [mockCoach, mockPlans]) expect(clear).not.toHaveBeenCalled();
  expect(mockRace).toHaveBeenCalled();
  expect(mockRain).toHaveBeenCalled();
  expect(await getWeightKg('alice')).toBeNull();
  expect(await getWeightKg('bob')).toBeNull();
  expect(mockKept.get('accounts')).toEqual({ alice: 'kept', bob: 'here' });
  await onlyAccount('alice'); // back again: hers, as before
  expect(mockKept.get('accounts')).toEqual({ alice: 'here', bob: 'kept' });
  for (const clear of [mockCoach, mockPlans]) expect(clear).not.toHaveBeenCalled();
});

it('Q25: "Keep plan" keeps Coach and race plans through other sign-ins and restarts; everything else goes, also when that needs a second try', async () => {
  await onlyAccount('alice');
  await setWeightKg('alice', 80);
  mockStop.mockRejectedValueOnce(new Error('sensor'));
  expect(await accountLeaves('alice', true)).toBe(false);
  expect(await getWeightKg('alice')).toBeNull();
  await onlyAccount(null);
  expect(mockStop).toHaveBeenCalledTimes(2);
  await onlyAccount('bob');
  await onlyAccount(null);
  expect(mockStop).toHaveBeenCalledTimes(2);
  expect(mockKept.get('accounts')).toEqual({ alice: 'kept', bob: 'here' });
  for (const clear of [mockCoach, mockPlans]) expect(clear).not.toHaveBeenCalled();
});

it('Q25: "Remove plan" that failed is finished before the same account sees its data again', async () => {
  await onlyAccount('alice');
  mockCoach.mockRejectedValueOnce(new Error('keystore'));
  expect(await accountLeaves('alice', false)).toBe(false);
  await onlyAccount('alice');
  expect(mockCoach).toHaveBeenCalledTimes(2);
  expect(mockKept.get('accounts')).toEqual({ alice: 'here' });
});

it('IR13-04: "Remove plan" that also fails at the next sign-in stays on the list', async () => {
  mockCoach.mockRejectedValueOnce(new Error('keystore')).mockRejectedValueOnce(new Error('keystore')).mockRejectedValueOnce(new Error('keystore'));
  await onlyAccount('alice');
  await accountLeaves('alice', false);
  await onlyAccount(null);
  await onlyAccount('alice');
  expect(mockCoach).toHaveBeenCalledTimes(3);
  await onlyAccount('alice');
  expect(mockCoach).toHaveBeenCalledTimes(4);
  await onlyAccount('alice');
  expect(mockCoach).toHaveBeenCalledTimes(4); // done
});

it('account deletion after an earlier "Keep plan" removes everything', async () => {
  await accountLeaves('alice', true);
  await onlyAccount('alice');
  expect(await accountLeaves('alice')).toBe(true);
  for (const clear of [mockCoach, mockPlans]) expect(clear).toHaveBeenCalledWith('alice');
  expect(mockKept.has('accounts')).toBe(false);
});

it('a removal that fails is remembered and finished at the next opening; the rest is removed at once', async () => {
  await onlyAccount('alice');
  mockCoach.mockRejectedValueOnce(new Error('keystore'));
  expect(await accountLeaves('alice')).toBe(false);
  expect(mockPlans).toHaveBeenCalledWith('alice');
  expect(mockKept.get('accounts')).toEqual({ alice: 'gone' });
  await onlyAccount(null);
  expect(mockCoach).toHaveBeenCalledTimes(2);
  expect(mockKept.has('accounts')).toBe(false);
  await onlyAccount('alice');
  expect(mockCoach).toHaveBeenCalledTimes(2);
});

it('a weight typed before this version belongs to who is signed in at the update, and to nobody otherwise', async () => {
  await AsyncStorage.setItem(OLD, '70');
  await onlyAccount('alice');
  expect(await getWeightKg('alice')).toBe(70);
  expect(await AsyncStorage.getItem(OLD)).toBeNull();
  await onlyAccount('bob');
  expect(await getWeightKg('bob')).toBeNull();
  mockKept.clear();
  await AsyncStorage.setItem(OLD, '70');
  await onlyAccount(null);
  await onlyAccount('bob');
  expect(await getWeightKg('bob')).toBeNull();
});

it('L-3: the phone’s copy of the emergency contacts goes with the account', async () => {
  const place = 'runlime.emergencyContacts.v1.alice';
  mockSecure.set(`${place}.n`, 'a:1');
  mockSecure.set(`${place}.a.0`, '[{"name":"Ana","phone":"868-555-0101"}]');
  mockKept.set('accounts', { alice: 'here' });
  await accountLeaves('alice');
  expect([...mockSecure.values()].join()).not.toContain('Ana');
});

it('B12-3: the kept profile goes at sign-out, also when Coach is kept, at account deletion, and when the removal failed first', async () => {
  const profile = { id: 'alice', display_name: 'Alice', nickname: null, home_region_id: 'pos', account_privacy: 'private' as const, runner_level: null, avatar_path: null, show_attendance_to_clubs: false };
  for (const keepPlan of [true, false]) {
    await onlyAccount('alice');
    await keepProfile(profile);
    expect(await keptProfile('alice')).toEqual(profile);
    expect(await keptProfile('bob')).toBeNull();
    mockBroken = /profile/;
    expect(await accountLeaves('alice', keepPlan)).toBe(false);
    mockBroken = null;
    await onlyAccount(null);
    expect(await keptProfile('alice')).toBeNull();
    await onlyAccount('alice');
    await keepProfile(profile);
    expect(await accountLeaves('alice', keepPlan)).toBe(true);
    expect(await keptProfile('alice')).toBeNull();
  }
});
