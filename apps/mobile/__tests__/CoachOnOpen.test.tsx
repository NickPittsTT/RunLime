import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

// B12-2 §6: the race date is checked when RunLime opens and each time it comes back to the front; a change moves the rain notices.
const mockCheck = jest.fn();
const mockRain = jest.fn(async () => undefined);
const mockTell = jest.fn();
let mockProfile: { id: string; home_region_id: string } | null = { id: 'alice', home_region_id: 'south' };
let mockSettings: Record<string, unknown> = { 'coach.enabled': true };
jest.mock('@/lib/raceCheck', () => ({ checkRaceDate: (...a: unknown[]) => mockCheck(...a), tellOldRacePlans: (u: string) => mockTell(u) }));
jest.mock('@/lib/coachRain', () => ({ refreshRainOnOpen: (...a: unknown[]) => mockRain(...(a as [])) }));
jest.mock('@/lib/useCoach', () => ({ refreshNudge: jest.fn() }));
jest.mock('expo-router', () => {
  function Stack() { return null; }
  Stack.Screen = function Screen() { return null; };
  return { Stack, useRouter: () => ({ push: jest.fn() }), useSegments: () => [], useFocusEffect: jest.fn() };
});
jest.mock('expo-notifications', () => ({ getLastNotificationResponseAsync: jest.fn(async () => null), addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }) }));
jest.mock('@/lib/push', () => ({ configureForegroundNotifications: jest.fn(), ensurePushChannel: jest.fn(), syncPushRegistration: jest.fn(), watchPushToken: () => undefined }));
jest.mock('@/lib/tracker', () => ({ bringBackService: async () => true, checkRunOnLaunch: async () => 'none', newAppSession: () => 1 }));
jest.mock('@/lib/usage', () => ({ countScreen: jest.fn(), startUsageCounts: jest.fn() }));
jest.mock('@/lib/challengeFriends', () => ({ retryUnshare: jest.fn() }));
jest.mock('@/lib/coachWeather', () => ({ tidyForecast: jest.fn() }));
jest.mock('@/lib/emergency', () => ({ tidyRaceEmergency: jest.fn() }));
jest.mock('@/lib/exportFile', () => ({ dropExports: async () => undefined }));
jest.mock('@/components/SharingNotice', () => ({ SharingNotice: () => null, useCloseLinks: jest.fn() }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => mockSettings }));
jest.mock('@/state/session', () => ({ useSession: () => ({ status: 'ready', profile: mockProfile }) }));

// eslint-disable-next-line import/first
import AppLayout from '../app/(app)/_layout';

const listeners: ((s: string) => void)[] = [];
const front = (s = 'active') => act(async () => { for (const fn of [...listeners]) fn(s); });
beforeEach(() => {
  jest.clearAllMocks();
  listeners.length = 0;
  mockSettings = { 'coach.enabled': true };
  mockCheck.mockResolvedValue(false);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, fn) => {
    listeners.push(fn as never);
    return { remove: () => { listeners.splice(listeners.indexOf(fn as never), 1); } } as never;
  });
});

it('checks at opening and each time RunLime comes back, not when it goes to the background', async () => {
  render(<AppLayout />);
  await act(async () => undefined);
  expect(mockCheck).toHaveBeenCalledTimes(1);
  expect(mockCheck).toHaveBeenCalledWith('alice', expect.any(Function));
  expect(mockTell).toHaveBeenCalledWith('alice');
  await front('background');
  expect(mockCheck).toHaveBeenCalledTimes(1);
  await front();
  expect(mockCheck).toHaveBeenCalledTimes(2);
  expect(mockRain).toHaveBeenCalledTimes(2);
  mockCheck.mockResolvedValue(true);
  await front();
  expect(mockRain).toHaveBeenCalledTimes(4); // the days changed: the rain notices are made again
});
it('after signing out an answer on its way counts for nothing, and with Coach off nothing is asked', async () => {
  const view = render(<AppLayout />);
  await act(async () => undefined);
  const active = mockCheck.mock.calls[0]![1] as () => boolean;
  expect(active()).toBe(true);
  mockProfile = null;
  view.rerender(<AppLayout />);
  await act(async () => undefined);
  expect(active()).toBe(false);
  await front();
  expect(mockCheck).toHaveBeenCalledTimes(1);
  view.unmount();
  mockProfile = { id: 'alice', home_region_id: 'south' };
  mockSettings = { 'coach.enabled': false };
  render(<AppLayout />);
  await front();
  expect(mockCheck).toHaveBeenCalledTimes(1);
});
