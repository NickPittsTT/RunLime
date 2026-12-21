/** Owner message 2026-12-21-12: the Emergency button and screen. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { coachRules } from '@runlime/shared/training';
import fs from 'node:fs';
import path from 'node:path';
import { Linking, Platform, Share } from 'react-native';

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => mockParams }));
const mockState: Record<string, unknown> = {};
jest.mock('@/lib/runDb', () => ({ getState: (k: string) => mockState[k] ?? null, setState: (k: string, v: unknown) => (mockState[k] = v) }));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) } } }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('@/lib/config', () => ({ config: { webUrl: 'https://runlime.example' } }));
jest.mock('@/lib/liveAlerts', () => ({ ...jest.requireActual('@/lib/liveAlerts'), liveAlert: jest.fn(), armNoSignal: async () => true, disarmNoSignal: async () => undefined }));
let mockFollowers: { id: string; display_name: string }[] = [];
jest.mock('@/lib/social', () => ({ fetchConnections: async () => ({ followers: mockFollowers }) }));
const mockNativeRace = jest.fn(async (_: string | null) => undefined);
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: () => ({ setEmergencyRace: (j: string | null) => mockNativeRace(j) }) }));
const mockLocation = {
  permission: 'granted',
  fix: { coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.parse('2026-12-21T10:00:00Z') } as unknown,
};
const mockRemove = jest.fn();
const mockWatch = jest.fn();
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: async () => ({ status: mockLocation.permission }),
  getLastKnownPositionAsync: async () => null,
  watchPositionAsync: async (options: unknown, cb: (l: unknown) => void) => {
    mockWatch(options);
    if (!mockLocation.fix) throw new Error('location off');
    cb(mockLocation.fix);
    return { remove: mockRemove };
  },
}));

/* eslint-disable import/first */
import EmergencyScreen from '../app/(app)/emergency';
import { EmergencyButton, HOLD_MS } from '@/components/EmergencyButton';
import { RACE_COPY_MS, loadRaceEmergency } from '@/lib/emergency';

const race = { event_id: 'e1', name: 'Savannah 5K', medical_tent: 'Beside the finish arch', contact_name: 'Race doctor', contact_phone: '868 555-0100' };
const share = { id: 'd62a53f8-1e52-4676-9673-c68f4f023c16', expires: '2099-01-01T00:00:00Z' };
let raceAnswer: { data: unknown; error: unknown };
const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
const shareSheet = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
const fetchSpy = jest.spyOn(globalThis, 'fetch');
const online = () => fetchSpy.mockResolvedValue({ ok: true, json: async () => ({ display_name: 'Whitehall, Maraval Road, Port of Spain, 190130, Trinidad and Tobago' }) } as Response);

beforeAll(async () => {
  Object.defineProperty(Platform, 'OS', { value: 'android' });
  fetchSpy.mockRejectedValue(new Error('offline'));
  mockRpc.mockResolvedValue({ data: null, error: null });
  render(<EmergencyScreen />); // warm-up render
  await screen.findByText('10.65000 North, 61.50000 West', {}, { timeout: 60_000 });
}, 60_000);
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  for (const k of Object.keys(mockState)) delete mockState[k];
  mockParams = {};
  mockFollowers = [];
  mockLocation.permission = 'granted';
  mockLocation.fix = { coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() };
  fetchSpy.mockRejectedValue(new Error('offline'));
  raceAnswer = { data: null, error: null };
  mockRpc.mockImplementation(async (fn: string) => (fn === 'event_emergency_today' ? raceAnswer : fn === 'open_live' ? { data: share, error: null } : { data: null, error: null }));
});

describe('the button', () => {
  it('a tap does nothing but explain; holding for a second opens the screen', () => {
    render(<EmergencyButton />);
    const button = screen.getByTestId('emergency-button');
    fireEvent.press(button);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByText('Hold the button for one second to open it.')).toBeTruthy();
    expect(HOLD_MS).toBe(1000);
    fireEvent(button, 'longPress');
    expect(mockPush).toHaveBeenCalledWith('/emergency');
    expect(openURL).not.toHaveBeenCalled();
  });
  it('works with a screen reader, where holding is hard', () => {
    render(<EmergencyButton eventId="e1" />);
    fireEvent(screen.getByTestId('emergency-button'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/emergency', params: { id: 'e1' } });
  });
});

describe('the screen', () => {
  it('never calls by itself; each number only opens the dialler', async () => {
    render(<EmergencyScreen />);
    await screen.findByText('10.65000 North, 61.50000 West');
    expect(openURL).not.toHaveBeenCalled();
    for (const [name, n] of [['Ambulance, 811', '811'], ['Police, 999', '999'], ['Fire, or backup ambulance, 990', '990']] as const) {
      fireEvent.press(screen.getByRole('button', { name }));
      expect(openURL).toHaveBeenLastCalledWith(`tel:${n}`);
    }
    // No permission to place calls exists in the app.
    const config = fs.readFileSync(path.resolve(__dirname, '../app.config.ts'), 'utf8') + fs.readFileSync(path.resolve(__dirname, '../modules/runlime-health/android/src/main/AndroidManifest.xml'), 'utf8');
    expect(config).not.toMatch(/CALL_PHONE|CALL_PRIVILEGED/);
  });

  it('offline: coordinates only, large, and it says so; online: the nearest address too', async () => {
    const { unmount } = render(<EmergencyScreen />);
    await screen.findByText('10.65000 North, 61.50000 West');
    expect(await screen.findByText(/no address found or no connection: read out the numbers above/)).toBeTruthy();
    expect(screen.queryByText(/^Near /)).toBeNull();
    unmount();
    expect(mockRemove).toHaveBeenCalled(); // GPS stops with the screen
    online();
    render(<EmergencyScreen />);
    expect(await screen.findByText('Near Whitehall, Maraval Road, Port of Spain')).toBeTruthy();
    const url = String(fetchSpy.mock.calls.at(-1)![0]);
    expect(url).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/reverse\?lat=10\.65000&lon=-61\.50000&/);
  });

  it('never opens Google’s “turn on Location Accuracy” box over the numbers (seen on the Android 16 emulator)', async () => {
    render(<EmergencyScreen />);
    await waitFor(() => expect(mockWatch).toHaveBeenCalledWith(expect.objectContaining({ mayShowUserSettingsDialog: false })));
  });

  it('no permission or no position: says what to tell the dispatcher', async () => {
    mockLocation.permission = 'denied';
    const { unmount } = render(<EmergencyScreen />);
    expect(await screen.findByText(/not allowed to use your location/)).toBeTruthy();
    unmount();
    mockLocation.permission = 'granted';
    mockLocation.fix = null;
    render(<EmergencyScreen />);
    expect(await screen.findByText(/Turn on location/)).toBeTruthy();
  });

  it('one tap starts live sharing with approved followers and offers the link', async () => {
    mockState.active = { id: 'run1' };
    mockState.share_people = ['f7'];
    mockFollowers = Array.from({ length: 7 }, (_, i) => ({ id: `f${i + 1}`, display_name: `Runner ${i + 1}` }));
    online();
    render(<EmergencyScreen />);
    await screen.findByText('Near Whitehall, Maraval Road, Port of Spain');
    expect(screen.getByText('Address: © OpenStreetMap contributors')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('open_live', { p_contacts: ['f7', 'f1', 'f2', 'f3', 'f4'] })); // five at most, last chosen first
    expect(await screen.findByText(/Live sharing is on with Runner 7, .*2 more can get your location by message/)).toBeTruthy();
    // MR7-11: address and coordinates in the same message. MR7-12: a tappable web link.
    const { message } = shareSheet.mock.calls[0]![0] as { message: string };
    expect(message).toContain('Near Whitehall, Maraval Road, Port of Spain. 10.65000 North, 61.50000 West');
    expect(message).toContain(`https://runlime.example/live/${share.id}`);
    expect(message).not.toContain('runlime://');
    // Already on: no second link, the same one is offered again.
    mockRpc.mockClear();
    fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    await waitFor(() => expect(shareSheet).toHaveBeenCalledTimes(2));
    expect(mockRpc).not.toHaveBeenCalledWith('open_live', expect.anything());
  });

  it('position not known yet: the message says so and still has the live link (MR7-11)', async () => {
    mockState.active = { id: 'run1' };
    mockFollowers = [{ id: 'f1', display_name: 'Runner 1' }];
    mockLocation.fix = null;
    render(<EmergencyScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    await waitFor(() => expect(shareSheet).toHaveBeenCalled());
    const { message } = shareSheet.mock.calls[0]![0] as { message: string };
    expect(message).toContain('My position is not known yet');
    expect(message).toContain('https://runlime.example/live/');
  });

  it('no run, no followers or no connection: says so and the location can go by message', async () => {
    render(<EmergencyScreen />);
    await screen.findByText('10.65000 North, 61.50000 West');
    const tap = () => fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    tap();
    expect(await screen.findByText(/works while a run is being recorded/)).toBeTruthy();
    mockState.active = { id: 'run1' };
    tap();
    expect(await screen.findByText(/no approved followers/)).toBeTruthy();
    mockFollowers = [{ id: 'f1', display_name: 'Runner 1' }];
    mockRpc.mockImplementation(async (fn: string) => (fn === 'open_live' ? { data: null, error: { message: 'offline' } } : raceAnswer));
    tap();
    expect(await screen.findByText(/could not start/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Send my location by message' }));
    expect(shareSheet).toHaveBeenLastCalledWith({ message: expect.stringContaining('10.65000 North, 61.50000 West') });
  });
});

describe('race day', () => {
  it('shows the medical tent and the race contact at the top, and keeps a copy for use without signal', async () => {
    mockParams = { id: 'e1' };
    raceAnswer = { data: race, error: null };
    const { unmount } = render(<EmergencyScreen />);
    expect(await screen.findByText('Medical tent: Beside the finish arch')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Race contact: Race doctor, 868 555-0100' }));
    expect(openURL).toHaveBeenLastCalledWith('tel:8685550100');
    // The Android lock-screen sheet gets the same details, with an end time.
    const sent = JSON.parse(mockNativeRace.mock.calls.at(-1)![0] as string) as { medical_tent: string; until: number };
    expect(sent.medical_tent).toBe('Beside the finish arch');
    expect(sent.until - Date.now()).toBeGreaterThan(RACE_COPY_MS - 60_000);
    unmount();
    raceAnswer = { data: null, error: { message: 'offline' } };
    render(<EmergencyScreen />);
    expect(await screen.findByText('Medical tent: Beside the finish arch')).toBeTruthy();
  });

  it('the copy ends after 14 hours, belongs to its own race, and goes when the team removes the details', async () => {
    raceAnswer = { data: race, error: null };
    const now = Date.now();
    await act(async () => void (await loadRaceEmergency('e1', now)));
    raceAnswer = { data: null, error: { message: 'offline' } };
    expect(await loadRaceEmergency('other', now + 1000)).toBeNull();
    expect((await loadRaceEmergency('e1', now + RACE_COPY_MS - 1))?.name).toBe('Savannah 5K');
    expect(await loadRaceEmergency('e1', now + RACE_COPY_MS)).toBeNull();
    raceAnswer = { data: null, error: null };
    expect(await loadRaceEmergency('e1', now + 1000)).toBeNull();
    expect(mockNativeRace).toHaveBeenLastCalledWith(null);
    raceAnswer = { data: null, error: { message: 'offline' } };
    expect(await loadRaceEmergency('e1', now + 2000)).toBeNull();
  });
});

describe('the lock-screen sheet (Android)', () => {
  const kotlin = fs.readFileSync(path.resolve(__dirname, '../modules/runlime-health/android/src/main/java/tt/runlime/health/EmergencyActivity.kt'), 'utf8');
  const manifest = fs.readFileSync(path.resolve(__dirname, '../modules/runlime-health/android/src/main/AndroidManifest.xml'), 'utf8');
  const patch = fs.readFileSync(path.resolve(__dirname, '../../../patches/expo-location@57.0.21.patch'), 'utf8');
  const service = fs.readFileSync(path.join(path.dirname(require.resolve('expo-location/package.json')), 'android/src/main/java/expo/modules/location/services/LocationTaskService.kt'), 'utf8');
  it('has its own notification channel: shown on the lock screen (not "silent"), without sound or vibration', () => {
    const channel = /fun runLimeEmergencyChannel[\s\S]*?createNotificationChannel/.exec(patch)![0];
    expect(channel).toContain('IMPORTANCE_DEFAULT');
    expect(channel).toContain('setSound(null, null)');
    expect(channel).toContain('enableVibration(false)');
    expect(patch).toContain('Notification.Builder(this, RUNLIME_EMERGENCY_CHANNEL)');
  });
  it('MR7-16: the run notification has a new channel too: on the lock screen, silent at the start and at every update', () => {
    const channel = /private fun prepareChannel[\s\S]*?createNotificationChannel/.exec(service)![0];
    expect(channel).toContain('IMPORTANCE_DEFAULT');
    expect(channel).not.toContain('IMPORTANCE_LOW');
    expect(channel).toContain('setSound(null, null)');
    expect(channel).toContain('enableVibration(false)');
    expect(service).toContain('mChannelId = RUNLIME_RUN_CHANNEL');
    const built = /fun buildServiceNotification[\s\S]*?\.build\(\)\n/.exec(service)![0]; // the start and the updates both use it
    expect(built).toContain('setOnlyAlertOnce(true)');
    expect(service).toContain('manager.notify(mServiceId, buildServiceNotification(serviceOptions))');
  });
  it('has the same numbers as the app and only ever opens the dialler', () => {
    const e = coachRules.emergency;
    expect(kotlin).toContain(`listOf("Ambulance" to "${e.ambulance}", "Police" to "${e.police}", "Fire, or backup ambulance" to "${e.fire}")`);
    expect(kotlin).toContain('Intent.ACTION_DIAL');
    expect(kotlin).not.toMatch(/ACTION_CALL|CALL_PHONE/);
  });
  it('credits OpenStreetMap when it shows an address', () => {
    expect(kotlin).toContain('Address: © OpenStreetMap contributors');
  });
  it('is private to RunLime, shows over the lock screen in its own task, and the run notification opens it', () => {
    const activity = /<activity android:name="tt\.runlime\.health\.EmergencyActivity"[^>]*>/.exec(manifest)![0];
    expect(activity).toContain('android:exported="false"');
    expect(activity).toContain('android:showWhenLocked="true"');
    expect(activity).toContain('android:taskAffinity=""');
    expect(patch).toContain('"tt.runlime.health.EmergencyActivity"');
    expect(patch).toContain('addAction(');
  });
});
