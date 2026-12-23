import { render } from '@testing-library/react-native';
import { colors, contrastRatio, darkColors } from '@runlime/ui-tokens';
import { headerOptionsFor } from '@/lib/theme';

// IR-15: stack headers follow the theme. The old static forest tint was 2.08:1 on the dark background.
const mockScreenOptions: unknown[] = [];
let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }));
jest.mock('expo-router', () => {
  function Stack({ screenOptions }: { screenOptions: unknown }) {
    mockScreenOptions.push(screenOptions);
    return null;
  }
  Stack.Screen = function Screen() {
    return null;
  };
  Stack.Protected = function Protected({ children }: { children: unknown }) {
    return children;
  };
  return { Stack, useRouter: () => ({ push: jest.fn() }), useSegments: () => [] };
});
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(async () => undefined), hideAsync: jest.fn(async () => undefined) }));
jest.mock('expo-notifications', () => ({ getLastNotificationResponseAsync: jest.fn(async () => null), addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }) }));
jest.mock('@/lib/push', () => ({ configureForegroundNotifications: jest.fn(), ensurePushChannel: jest.fn(), syncPushRegistration: jest.fn(), watchPushToken: () => undefined }));
jest.mock('@/lib/tracker', () => ({ bringBackService: async () => true, checkRunOnLaunch: async () => 'none' }));
jest.mock('@/lib/usage', () => ({ countScreen: jest.fn(), startUsageCounts: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: ({ children }: { children: unknown }) => children }));
jest.mock('@/state/session', () => ({
  SessionProvider: ({ children }: { children: unknown }) => children,
  useSession: () => ({ status: 'ready', profile: null }),
}));

// eslint-disable-next-line import/first
import AuthLayout from '../app/(auth)/_layout';
// eslint-disable-next-line import/first
import AppLayout from '../app/(app)/_layout';
// eslint-disable-next-line import/first
import RootLayout from '../app/_layout';

describe('IR-15 header contrast', () => {
  it.each([
    ['light', colors],
    ['dark', darkColors],
  ] as const)('%s: back arrow and title on the header background ≥ 4.5:1', (_name, c) => {
    const o = headerOptionsFor(c);
    expect(contrastRatio(o.headerTintColor, o.headerStyle.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(o.headerTitleStyle.color, o.headerStyle.backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['light', colors],
    ['dark', darkColors],
  ] as const)('%s: all three stacks use the theme colours', (name, c) => {
    mockScheme = name;
    mockScreenOptions.length = 0;
    render(<RootLayout />);
    render(<AppLayout />);
    render(<AuthLayout />);
    expect(mockScreenOptions).toHaveLength(3);
    for (const o of mockScreenOptions) expect(o).toEqual(headerOptionsFor(c));
  });
});
