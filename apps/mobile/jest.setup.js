/* global jest */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// MapLibre is a native view; render its components as plain Views in tests.
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const passthrough = (name) => {
    const C = ({ children, ...props }) => React.createElement(View, { testID: props.testID ?? `maplibre-${name}` }, children);
    C.displayName = name;
    return C;
  };
  return { Map: passthrough('Map'), Camera: passthrough('Camera'), GeoJSONSource: passthrough('GeoJSONSource'), Layer: passthrough('Layer'), Marker: passthrough('Marker') };
});
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getLastKnownPositionAsync: jest.fn(async () => ({ coords: { latitude: 10.65, longitude: -61.5 } })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 10.65, longitude: -61.5 } })),
}));

// Slice 6.16: on-device speech (native module) for spoken run updates.
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));

// Resolve Expo’s lazy fetch getter while the Jest native module registry is still available.
void globalThis.fetch;

// 21-16 §2: the Coach weather lookup is its own module (rough location → Open-Meteo). Screens get no forecast unless a
// test sets one (CoachWeather.test.tsx); coachWeather's own tests use jest.requireActual.
jest.mock('@/lib/coachWeather', () => ({
  tidyForecast: jest.fn(async () => undefined),
  loadForecast: jest.fn(async () => null),
  scheduleWeatherNotices: jest.fn(async () => []),
  setBackgroundRain: jest.fn(async () => undefined),
  forgetRain: jest.fn(async () => undefined),
  roughPlace: jest.fn(async () => ({ lat: 10.65, lng: -61.5 })),
  NUDGE_ID: 'coach-nudge',
  weatherNoticeId: (d) => `coach-weather-${d}`,
}));

// IR13-12: a shared file is deleted a minute after the share window closes (lib/exportFile.ts). A finished test process does not wait
// for that; Jest had to end it by force ("A worker process has failed to exit gracefully").
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = Object.assign((f, ms, ...a) => {
  const t = realTimeout(f, ms, ...a);
  if (ms >= 60_000) t.unref?.();
  return t;
}, realTimeout);
