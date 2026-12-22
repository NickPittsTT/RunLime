/** Owner queue Q1: the dot, follow-me, recentre and zoom on the run map and the live-sharing map. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FOLLOW_ZOOM, RaceMap, type MapPosition } from '@/components/RaceMap';

const mockCamera = { jumpTo: jest.fn(), easeTo: jest.fn(), zoomTo: jest.fn() };
const mockMounts = jest.fn();
let mockMap: Record<string, (e: unknown) => void> = {};
let mockSource: { features: { properties: { part: string }; geometry: { coordinates: unknown } }[] } | null = null;
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = jest.requireActual('react');
  return {
    Map: (p: { children: React.ReactNode }) => {
      mockMap = p as never;
      React.useEffect(() => mockMounts(), []);
      return p.children;
    },
    Camera: React.forwardRef(function TestCamera(_: unknown, ref: React.Ref<unknown>) {
      React.useImperativeHandle(ref, () => mockCamera);
      return null;
    }),
    GeoJSONSource: ({ id, data }: { id: string; data: never }) => {
      if (id === 'me') mockSource = data;
      return null;
    },
    Layer: () => null,
    Marker: () => null,
  };
});
const at = (lat: number, more: Partial<MapPosition> = {}) => <RaceMap label="Live" me={{ lat, lng: -61, ...more }} />;
const moved = (userInteraction: boolean, zoom = 14) => act(() => {
  mockMap.onRegionWillChange!({ nativeEvent: { userInteraction, zoom } });
  mockMap.onRegionDidChange!({ nativeEvent: { userInteraction, zoom } });
});
beforeEach(() => {
  jest.clearAllMocks();
  mockSource = null;
});

it('follows at street level; the map is never re-created', () => {
  const view = render(at(10));
  expect(mockCamera.jumpTo).toHaveBeenLastCalledWith({ center: [-61, 10], zoom: FOLLOW_ZOOM });
  view.rerender(at(11));
  expect(mockCamera.easeTo).toHaveBeenLastCalledWith({ center: [-61, 11], zoom: FOLLOW_ZOOM, duration: 600 });
  expect(mockMounts).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText('Recentre the map and follow')).toBeNull();
});

it('a drag or pinch stops following until Recentre; the app’s own moves do not', () => {
  const view = render(at(10));
  moved(false);
  view.rerender(at(11));
  expect(mockCamera.easeTo).toHaveBeenCalledTimes(1);
  moved(true, 12);
  view.rerender(at(12));
  expect(mockCamera.easeTo).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByLabelText('Recentre the map and follow'));
  expect(mockCamera.easeTo).toHaveBeenLastCalledWith({ center: [-61, 12], zoom: FOLLOW_ZOOM, duration: 600 });
  expect(screen.queryByLabelText('Recentre the map and follow')).toBeNull();
});

it('a drag still stops following when its first event was lost (the app was moving the map)', () => {
  const view = render(at(10));
  act(() => mockMap.onRegionIsChanging!({ nativeEvent: { userInteraction: true, zoom: 14 } }));
  view.rerender(at(11));
  expect(mockCamera.easeTo).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Recentre the map and follow')).toBeTruthy();
  expect(mockMap.onRegionIsChanging).toBeUndefined(); // no per-frame events once it stopped following
});

it('the zoom buttons zoom within limits, and following keeps the chosen zoom', () => {
  const view = render(at(10));
  fireEvent.press(screen.getByLabelText('Zoom in'));
  expect(mockCamera.zoomTo).toHaveBeenLastCalledWith(17, { duration: 250 });
  view.rerender(at(11));
  expect(mockCamera.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 17 }));
  for (let i = 0; i < 20; i++) fireEvent.press(screen.getByLabelText('Zoom out'));
  expect(mockCamera.zoomTo).toHaveBeenLastCalledWith(8, { duration: 250 });
});

it('draws the dot, and the accuracy ring only when the accuracy is known', () => {
  const view = render(at(10, { accuracyM: 20 }));
  expect(mockSource!.features.map((f) => f.properties.part)).toEqual(['ring', 'dot']);
  view.rerender(at(10));
  expect(mockSource!.features.map((f) => f.properties.part)).toEqual(['dot']);
});

it('waits for the first position, then goes to it; maps without `me` get no dot or buttons', () => {
  const view = render(<RaceMap label="Run" me={null} />);
  expect(mockCamera.jumpTo).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Zoom in')).toBeNull();
  view.rerender(at(10));
  expect(mockCamera.jumpTo).toHaveBeenCalledTimes(1);
  view.unmount();
  render(<RaceMap label="Races" />);
  expect(mockMap.onRegionWillChange).toBeUndefined();
  expect(screen.queryByLabelText('Zoom in')).toBeNull();
});
