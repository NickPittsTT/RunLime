/** Owner message 2026-12-21-07: route replay and the Outdoors / Light / Dark switch. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MAP_STYLES } from '@runlime/shared/events';
import { AccessibilityInfo, BackHandler } from 'react-native';
import { RaceMap } from '@/components/RaceMap';
import { MAP_WAIT_MS, RouteReplay } from '@/components/RouteReplay';

const mockEase = jest.fn();
const mockFit = jest.fn();
let mockMap: Record<string, unknown> = {};
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    Map: ({ children, ...p }: { children: unknown }) => ((mockMap = p), React.createElement(View, null, children)),
    Camera: ({ ref }: { ref: unknown }) => (React.useImperativeHandle(ref, () => ({ easeTo: mockEase, fitBounds: mockFit, jumpTo: jest.fn() })), null),
    GeoJSONSource: ({ id, data }: { id: string; data: unknown }) => React.createElement(View, { testID: `source-${id}`, data }),
    Layer: () => null,
    Marker: () => null,
  };
});

const route = Array.from({ length: 21 }, (_, i) => [-61.5 + i * 0.0005, 10.65] as [number, number]);
const run = { distance_m: 1100, moving_seconds: 420 };
const drawn = () => (screen.getByTestId('source-replay').props as { data: { geometry: { coordinates: [number, number][][] } } }).data.geometry.coordinates;
const start = async (onClose = jest.fn()) => {
  render(<RouteReplay route={route} breaks={null} run={run} onClose={onClose} />);
  await act(async () => undefined);
  return onClose;
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

it('draws the route while a tilted camera follows, then shows the whole route', async () => {
  await start();
  expect(screen.getByText('0.00 km')).toBeTruthy(); // waits for the map
  act(() => jest.advanceTimersByTime(1000));
  expect(screen.getByText('0.00 km')).toBeTruthy();
  act(() => (mockMap.onDidFinishLoadingStyle as () => void)());
  act(() => jest.advanceTimersByTime(5000));
  const part = drawn()[0]!.at(-1)![0];
  expect(part).toBeGreaterThan(-61.5);
  expect(part).toBeLessThan(-61.49);
  expect(mockEase).toHaveBeenLastCalledWith(expect.objectContaining({ center: drawn()[0]!.at(-1), pitch: 60 }));
  act(() => jest.advanceTimersByTime(20_000));
  expect(screen.getByText('1.10 km · 7:00')).toBeTruthy();
  expect(mockFit).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByRole('button', { name: 'Play again' }));
  act(() => jest.advanceTimersByTime(2000));
  expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
  expect(drawn()[0]!.at(-1)![0]).toBeLessThan(-61.497);
});

it('Skip goes to the end; Close and the Back button leave', async () => {
  const back = jest.spyOn(BackHandler, 'addEventListener');
  const onClose = await start();
  fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
  expect(screen.getByText('1.10 km · 7:00')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect((back.mock.calls.at(-1)![1] as () => boolean)()).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('no signal: plays on a plain background from the saved route', async () => {
  await start();
  expect(mockMap.mapStyle).toBe(MAP_STYLES.outdoors.url);
  act(() => jest.advanceTimersByTime(MAP_WAIT_MS));
  expect(mockMap.mapStyle).toMatchObject({ sources: {} });
  expect(screen.getByText(/No map without a connection/)).toBeTruthy();
  act(() => jest.advanceTimersByTime(5000));
  expect(drawn()[0]!.at(-1)![0]).toBeGreaterThan(-61.499);
});

it('"Remove animations" on the phone: the finished route straight away', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  await start();
  expect(screen.getByText('1.10 km · 7:00')).toBeTruthy();
  expect(mockEase).toHaveBeenCalledTimes(1); // the first frame only, before the setting was read
});

it('the map switch: free styles, remembered on the phone, only where offered', async () => {
  jest.useRealTimers();
  const { unmount } = render(<RaceMap label="Run route" height={200} route={route} mapSwitch />);
  expect(mockMap.mapStyle).toBe(MAP_STYLES.outdoors.url);
  fireEvent.press(screen.getByText('Dark'));
  expect(mockMap.mapStyle).toBe(MAP_STYLES.dark.url);
  await waitFor(async () => expect(await AsyncStorage.getItem('map-style')).toBe('dark'));
  unmount();
  const again = render(<RaceMap label="Run route" height={200} route={route} mapSwitch />);
  await waitFor(() => expect(mockMap.mapStyle).toBe(MAP_STYLES.dark.url));
  again.unmount();
  render(<RaceMap label="Race map" height={200} route={route} />);
  await act(async () => undefined);
  expect(mockMap.mapStyle).toBe(MAP_STYLES.outdoors.url); // race maps stay as they were
  expect(screen.queryByText('Dark')).toBeNull();
  for (const s of Object.values(MAP_STYLES)) expect(s.url).toMatch(/^https:\/\/tiles\.openfreemap\.org\/styles\//);
});
