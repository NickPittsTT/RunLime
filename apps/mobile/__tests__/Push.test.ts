import { Linking } from 'react-native';
import { PUSH_CHANNEL_ID, disablePushForThisPhone, retryPendingUnregister, syncPushRegistration, watchPushToken, openRaceNoticeSettings } from '@/lib/push';

const mockPerms = jest.fn();
const mockChannel = jest.fn(async () => null);
const mockDeleteChannel = jest.fn(async () => undefined);
const mockToken = jest.fn(async () => ({ data: 'ExponentPushToken[abc123]' }));
const mockRpc = jest.fn(async () => ({ error: null as null | { message: string } }));
let mockListener: (t: { type: string; data: string }) => void = () => undefined;
const mockStore = new Map<string, string>();
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: () => mockPerms(),
  setNotificationChannelAsync: (...a: unknown[]) => mockChannel(...(a as [])),
  deleteNotificationChannelAsync: (...a: unknown[]) => mockDeleteChannel(...(a as [])),
  getExpoPushTokenAsync: (...a: unknown[]) => mockToken(...(a as [])),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  setNotificationHandler: jest.fn(),
  addPushTokenListener: (f: (t: { type: string; data: string }) => void) => ((mockListener = f), { remove: jest.fn() }),
}));
jest.mock('expo-constants', () => ({ expoConfig: { android: { package: 'tt.runlime.app.dev' }, extra: { eas: { projectId: 'proj-1' } } } }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, Linking: { openSettings: jest.fn(), sendIntent: jest.fn(async () => undefined) } }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockStore.delete(k)),
}));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...(a as [])) } }));

const unregisterCalls = () => mockRpc.mock.calls.filter((c) => (c as unknown[])[0] === 'unregister_push_token');

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  mockRpc.mockImplementation(async () => ({ error: null }));
  mockToken.mockImplementation(async () => ({ data: 'ExponentPushToken[abc123]' }));
});

describe('phone registration', () => {
  it('allowed: creates the loud channel (sound + banner), removes old channels, registers this phone with the EAS project token', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    await expect(syncPushRegistration()).resolves.toBe('on');
    expect(PUSH_CHANNEL_ID).toBe('race-alerts');
    expect(mockChannel).toHaveBeenCalledWith('race-alerts', expect.objectContaining({ importance: 5, sound: 'default', enableVibrate: true }));
    expect(mockDeleteChannel).toHaveBeenCalledWith('race-updates');
    expect(mockToken).toHaveBeenCalledWith({ projectId: 'proj-1' });
    expect(mockRpc).toHaveBeenCalledWith('register_push_token', { p_token: 'ExponentPushToken[abc123]', p_platform: 'android' });
  });

  it('T-1: registering does not start itself again (asking the phone for its token also calls the listener)', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    const phone = (data: string) => ({ type: 'android', data });
    let asked = 0;
    // As on Android: without a token in hand, Expo asks the phone, and the phone tells every listener.
    mockToken.mockImplementation((async (o?: { devicePushToken?: unknown }) => {
      if (!o?.devicePushToken && ++asked < 50) mockListener(phone('fcm-1'));
      return { data: 'ExponentPushToken[abc123]' };
    }) as never);
    const flush = () => new Promise((r) => setTimeout(r, 30));
    const registered = () => mockRpc.mock.calls.filter((c) => (c as unknown[])[0] === 'register_push_token').length;
    const stop = watchPushToken();
    await syncPushRegistration();
    await flush();
    expect(asked).toBe(1);
    expect(registered()).toBe(2);
    mockListener(phone('fcm-1'));
    await flush();
    expect(registered()).toBe(2);
    mockListener(phone('fcm-2')); // the phone really got a new token
    await flush();
    expect(registered()).toBe(3);
    expect(mockToken).toHaveBeenLastCalledWith({ projectId: 'proj-1', devicePushToken: phone('fcm-2') });
    stop();
  });

  it('not allowed: never prompts and registers nothing', async () => {
    mockPerms.mockResolvedValue({ granted: false, canAskAgain: true });
    await expect(syncPushRegistration()).resolves.toBe('off');
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('server refuses: reports "unavailable", not "on"', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    mockRpc.mockResolvedValueOnce({ error: { message: 'nope' } });
    await expect(syncPushRegistration()).resolves.toBe('unavailable');
  });
});

describe('sign-out detaches the phone (owner retest B1)', () => {
  it('uses the stored token: no Expo call needed at sign-out', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    await syncPushRegistration();
    mockToken.mockClear();
    mockToken.mockRejectedValue(new Error('offline'));
    await disablePushForThisPhone();
    expect(mockToken).not.toHaveBeenCalled();
    expect(unregisterCalls()).toEqual([['unregister_push_token', { p_token: 'ExponentPushToken[abc123]' }]]);
  });

  it('server unreachable: the removal is kept and retried later (signed out), until it succeeds', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    await syncPushRegistration();
    mockRpc.mockImplementation(async () => ({ error: { message: 'network' } }));
    await disablePushForThisPhone();
    await retryPendingUnregister(); // still offline
    expect(unregisterCalls()).toHaveLength(2);
    mockRpc.mockImplementation(async () => ({ error: null }));
    await retryPendingUnregister(); // back online
    expect(unregisterCalls()).toHaveLength(3);
    await retryPendingUnregister(); // nothing left to retry
    expect(unregisterCalls()).toHaveLength(3);
  });

  it('a pending removal reaches the server before the phone is attached to the next account', async () => {
    mockPerms.mockResolvedValue({ granted: true });
    await syncPushRegistration();
    mockRpc.mockImplementation(async () => ({ error: { message: 'network' } }));
    await disablePushForThisPhone();
    mockRpc.mockImplementation(async () => ({ error: null }));
    await syncPushRegistration(); // next account signs in
    const names = mockRpc.mock.calls.map((c) => (c as unknown[])[0]);
    expect(names.lastIndexOf('unregister_push_token')).toBeLessThan(names.lastIndexOf('register_push_token'));
  });

  it('no token stored and none available: sign-out does nothing and never throws', async () => {
    mockToken.mockRejectedValue(new Error('no Firebase'));
    await expect(disablePushForThisPhone()).resolves.toBeUndefined();
    expect(unregisterCalls()).toHaveLength(0);
  });
});

it('item 10: opens Android’s own page for the race notices, where the lock screen is allowed; RunLime’s page when there is none', async () => {
  await openRaceNoticeSettings();
  expect(mockChannel).toHaveBeenCalled(); // the page is empty for a channel that does not exist yet
  expect(Linking.sendIntent).toHaveBeenCalledWith('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
    { key: 'android.provider.extra.APP_PACKAGE', value: 'tt.runlime.app.dev' },
    { key: 'android.provider.extra.CHANNEL_ID', value: 'race-alerts' },
  ]);
  expect(Linking.openSettings).not.toHaveBeenCalled();
  (Linking.sendIntent as jest.Mock).mockRejectedValueOnce(new Error('no page'));
  await openRaceNoticeSettings();
  expect(Linking.openSettings).toHaveBeenCalled();
});

it('IR12-01: only news about a race itself is public on a locked phone, never a personal check-in notice', () => {
  const fs = jest.requireActual('fs') as typeof import('fs');
  const path = jest.requireActual('path') as typeof import('path');
  const patch = fs.readFileSync(path.resolve(__dirname, '../../../patches/expo-notifications@57.0.23.patch'), 'utf8');
  const list = /RACE_NEWS = setOf\(([^)]*)\)/.exec(patch)![1]!;
  expect([...list.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]).sort()).toEqual(['race_back_on', 'race_cancelled', 'race_postponed', 'smart_race']);
});
