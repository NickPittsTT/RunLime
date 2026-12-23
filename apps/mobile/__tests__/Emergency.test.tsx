/** Owner message 2026-12-21-12: the Emergency button and screen. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { OLD_PLACE_MS, SAME_STREET_M } from '@runlime/shared/location';
import { coachRules } from '@runlime/shared/training';
import fs from 'node:fs';
import path from 'node:path';
import { Linking, Platform, Share } from 'react-native';

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => mockParams, useFocusEffect: (f: () => void) => jest.requireActual('react').useEffect(f, [f]) }));
const mockSecure = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => void mockSecure.delete(k),
}));
let mockSaved: unknown[] | null = [];
const mockCall = jest.fn(async (_name: string, init?: { body?: string }) => {
  if (mockSaved === null) throw new Error('offline');
  if (init?.body) mockSaved = (JSON.parse(init.body) as { contacts: unknown[] }).contacts;
  return { ok: true, json: async () => ({ contacts: mockSaved }) };
});
jest.mock('@/lib/edgeFunctions', () => ({ callFunction: (...a: unknown[]) => mockCall(...(a as [string])) }));
const mockState: Record<string, unknown> = {};
const mockKept: Record<string, unknown> = {};
jest.mock('@/lib/runDb', () => ({
  getState: (k: string) => mockState[k] ?? null, setState: (k: string, v: unknown) => (mockState[k] = v), runOwner: () => 'me',
  getKept: (k: string) => mockKept[k] ?? null, setKept: (k: string, v: unknown) => (mockKept[k] = v),
}));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) } } }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('@/lib/config', () => ({ config: { webUrl: 'https://runlime.example' } }));
jest.mock('@/lib/liveAlerts', () => ({ ...jest.requireActual('@/lib/liveAlerts'), liveAlert: jest.fn(), armNoSignal: async () => true, disarmNoSignal: async () => undefined }));
let mockFollowers: { id: string; display_name: string }[] = [];
jest.mock('@/lib/social', () => ({ fetchConnections: async () => ({ followers: mockFollowers, requests: [] }) }));
let mockSlowMs = 0;
jest.mock('@/lib/emergency', () => {
  const real = jest.requireActual('@/lib/emergency');
  return { ...real, shareWithFollowers: async (shown: unknown) => { const answer = await real.shareWithFollowers(shown); if (mockSlowMs) await new Promise((r) => setTimeout(r, mockSlowMs)); return answer; } };
});
const mockNativeRace = jest.fn(async (_: string | null) => undefined);
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: () => ({ setEmergencyRace: (j: string | null) => mockNativeRace(j) }) }));
const mockLocation = {
  permission: 'granted',
  fix: { coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.parse('2026-12-21T10:00:00Z') } as unknown,
};
const mockRemove = jest.fn();
const mockWatch = jest.fn();
let mockMove: (l: unknown) => void = () => undefined;
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: async () => ({ status: mockLocation.permission }),
  getLastKnownPositionAsync: async () => null,
  watchPositionAsync: async (options: unknown, cb: (l: unknown) => void) => {
    mockWatch(options);
    mockMove = cb;
    if (!mockLocation.fix) throw new Error('location off');
    cb(mockLocation.fix);
    return { remove: mockRemove };
  },
}));

/* eslint-disable import/first */
import EmergencyScreen from '../app/(app)/emergency';
import EmergencyContactScreen from '../app/(app)/emergency-contact';
import { EmergencyButton } from '@/components/EmergencyButton';
import { forgetRaceEmergency, RACE_COPY_MS, loadRaceEmergency, tidyRaceEmergency } from '@/lib/emergency';

const race = { event_id: 'e1', name: 'Savannah 5K', medical_tent: 'Beside the finish arch', contact_name: 'Race doctor', contact_phone: '868 555-0100' };
const share = { id: 'd62a53f8-1e52-4676-9673-c68f4f023c16', expires: '2099-01-01T00:00:00Z' };
let raceAnswer: { data: unknown; error: unknown };
const SAY = 'Say the street, junction or landmark you can see.';
const HERE = 'Near Whitehall, Maraval Road, Port of Spain';
const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
const shareSheet = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
const fetchSpy = jest.spyOn(globalThis, 'fetch');
const online = () => fetchSpy.mockResolvedValue({ ok: true, json: async () => ({ display_name: 'Whitehall, Maraval Road, Port of Spain, 190130, Trinidad and Tobago' }) } as Response);

beforeAll(async () => {
  Object.defineProperty(Platform, 'OS', { value: 'android' });
  fetchSpy.mockRejectedValue(new Error('offline'));
  mockRpc.mockResolvedValue({ data: null, error: null });
  render(<EmergencyScreen />); // warm-up render
  await screen.findByText(SAY, {}, { timeout: 60_000 });
}, 60_000);
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  for (const k of Object.keys(mockState)) delete mockState[k];
  for (const k of Object.keys(mockKept)) delete mockKept[k];
  mockParams = {};
  mockFollowers = [];
  mockSlowMs = 0;
  mockSaved = [];
  mockSecure.clear();
  mockLocation.permission = 'granted';
  mockLocation.fix = { coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() };
  fetchSpy.mockRejectedValue(new Error('offline'));
  raceAnswer = { data: null, error: null };
  mockRpc.mockImplementation(async (fn: string) => (fn === 'event_emergency_today' ? raceAnswer : fn === 'open_live' ? { data: share, error: null } : { data: null, error: null }));
});

describe('the button', () => {
  it('one tap opens the screen, with no holding; it calls nobody and shares nothing', () => {
    render(<EmergencyButton />);
    const button = screen.getByTestId('emergency-button');
    expect(button).toHaveTextContent('Emergency');
    fireEvent.press(button);
    expect(mockPush).toHaveBeenCalledWith('/emergency');
    expect(openURL).not.toHaveBeenCalled();
    expect(shareSheet).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
    fireEvent.press(button); // a second, quick tap does not open it twice
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
  it('from a race page it opens on that race', () => {
    render(<EmergencyButton eventId="e1" />);
    fireEvent.press(screen.getByTestId('emergency-button'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/emergency', params: { id: 'e1' } });
  });
});

const ana = { name: 'Ana', phone: '868-555-0101' };
const ben = { name: 'Ben', phone: '020 7946 0000' };
describe('Tell [name] where I am (L-3)', () => {
  it('opens SMS or WhatsApp to that person with the place typed in; nothing is sent by the app', async () => {
    mockSaved = [ana, ben];
    online();
    render(<EmergencyScreen />);
    await screen.findByText(HERE);
    expect(await screen.findByText('Tell Ana where I am')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Tell Ana where I am by SMS' }));
    const sms = openURL.mock.lastCall![0];
    expect(sms).toMatch(/^sms:8685550101\?body=/);
    expect(decodeURIComponent(sms)).toMatch(/Emergency\. I am near Whitehall, Maraval Road, Port of Spain .*\nMap: https:/);
    fireEvent.press(screen.getByRole('button', { name: 'Tell Ana where I am by WhatsApp' }));
    expect(openURL.mock.lastCall![0]).toMatch(/^whatsapp:\/\/send\?phone=18685550101&text=Emergency/);
    // A number WhatsApp could take for someone else's is offered by SMS only.
    expect(screen.queryByRole('button', { name: 'Tell Ben where I am by WhatsApp' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tell Ben where I am by SMS' })).toBeTruthy();
    expect(shareSheet).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalledWith('open_live', expect.anything());
  });
  it('works without a connection from the phone’s own copy, and before the position is known', async () => {
    mockSaved = [ana];
    const first = render(<EmergencyScreen />);
    await screen.findByText('Tell Ana where I am');
    first.unmount();
    mockSaved = null; // offline
    mockLocation.fix = null;
    render(<EmergencyScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Tell Ana where I am by SMS' }));
    expect(decodeURIComponent(openURL.mock.lastCall![0])).toContain('Emergency. I need help. My position is not known yet.');
  });
  it('no WhatsApp on the phone: says so and names SMS', async () => {
    mockSaved = [ana];
    render(<EmergencyScreen />);
    openURL.mockRejectedValueOnce(new Error('no app'));
    fireEvent.press(await screen.findByRole('button', { name: 'Tell Ana where I am by WhatsApp' }));
    expect(await screen.findByText('WhatsApp could not be opened. Use SMS for Ana.')).toBeTruthy();
  });
  it('nobody saved: offers to add someone', async () => {
    render(<EmergencyScreen />);
    fireEvent.press(await screen.findByText('Save up to three emergency contacts'));
    expect(mockPush).toHaveBeenCalledWith('/emergency-contact');
  });
});

describe('the contacts screen (L-3)', () => {
  const saves = () => mockCall.mock.calls.filter((c) => c[1]);
  it('a new person is saved only after the runner says they agreed; three at most', async () => {
    render(<EmergencyContactScreen />);
    fireEvent.changeText(await screen.findByTestId('contact-name-1'), 'Ana');
    fireEvent.changeText(screen.getByTestId('contact-phone-1'), '12');
    fireEvent.press(screen.getByTestId('contacts-save'));
    expect(screen.getByText('Ana: type a valid phone number.')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('contact-phone-1'), '868-555-0101');
    fireEvent.press(screen.getByTestId('contacts-save'));
    expect(screen.getByText('Ask each person first, then tick the box.')).toBeTruthy();
    expect(saves()).toHaveLength(0);
    fireEvent.press(screen.getByTestId('contacts-agreed'));
    fireEvent.press(screen.getByText('Add another contact'));
    fireEvent.press(screen.getByText('Add another contact'));
    expect(screen.queryByText('Add another contact')).toBeNull();
    fireEvent.press(screen.getByTestId('contacts-save')); // the two empty ones are left out
    expect(await screen.findByText(/^Saved\./)).toBeTruthy();
    expect(mockSaved).toEqual([ana]);
    expect([...mockSecure.values()].join()).toContain('868-555-0101');
  });
  it('removing someone needs no tick, and takes them off the phone too', async () => {
    mockSaved = [ana, ben];
    render(<EmergencyContactScreen />);
    fireEvent.press(await screen.findByText('Remove contact 1'));
    expect(screen.queryByTestId('contacts-agreed')).toBeNull();
    fireEvent.press(screen.getByTestId('contacts-save'));
    expect(await screen.findByText(/^Saved\./)).toBeTruthy();
    expect(mockSaved).toEqual([ben]);
    fireEvent.press(screen.getByText('Remove contact 1'));
    fireEvent.press(screen.getByTestId('contacts-save'));
    expect(await screen.findByText('All contacts removed.')).toBeTruthy();
    expect(mockSaved).toEqual([]);
    expect([...mockSecure.values()].join()).not.toContain('Ben');
  });
  it('no connection: shows the phone’s copy, and cannot overwrite the saved list with it', async () => {
    mockSaved = [ana];
    render(<EmergencyContactScreen />);
    await screen.findByDisplayValue('Ana');
    screen.unmount();
    mockSaved = null;
    render(<EmergencyContactScreen />);
    expect(await screen.findByText(/Could not load your contacts/)).toBeTruthy();
    expect(screen.getByDisplayValue('Ana')).toBeTruthy();
    fireEvent.press(screen.getByTestId('contacts-save'));
    expect(saves()).toHaveLength(0);
  });
});

describe('the screen', () => {
  it('never calls by itself; each number only opens the dialler', async () => {
    render(<EmergencyScreen />);
    await screen.findByText(SAY);
    expect(openURL).not.toHaveBeenCalled();
    for (const [name, n] of [['Ambulance, 811', '811'], ['Police, 999', '999'], ['Fire, or backup ambulance, 990', '990']] as const) {
      fireEvent.press(screen.getByRole('button', { name }));
      expect(openURL).toHaveBeenLastCalledWith(`tel:${n}`);
    }
    // No permission to place calls exists in the app.
    const config = fs.readFileSync(path.resolve(__dirname, '../app.config.ts'), 'utf8') + fs.readFileSync(path.resolve(__dirname, '../modules/runlime-health/android/src/main/AndroidManifest.xml'), 'utf8');
    expect(config).not.toMatch(/CALL_PHONE|CALL_PRIVILEGED/);
  });

  it('FA-04: offline it says what to say, never coordinates; online the street leads; the map link opens the map', async () => {
    const { unmount } = render(<EmergencyScreen />);
    expect(await screen.findByText(SAY)).toBeTruthy();
    expect(await screen.findByText(/no street name found, or no connection/)).toBeTruthy();
    expect(screen.queryByText(/North|\d\.\d{4}/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Open this place on the map' }));
    expect(openURL).toHaveBeenLastCalledWith('https://www.google.com/maps/search/?api=1&query=10.65000%2C-61.50000');
    unmount();
    expect(mockRemove).toHaveBeenCalled(); // GPS stops with the screen
    online();
    render(<EmergencyScreen />);
    expect(await screen.findByText(HERE)).toBeTruthy();
    expect(screen.queryByText(/North|\d\.\d{4}/)).toBeNull();
    const url = String(fetchSpy.mock.calls.at(-1)![0]);
    expect(url).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/reverse\?lat=10\.65000&lon=-61\.50000&/);
  });

  it('FA-04: moving on while the street is looked up: the answer never labels the new position', async () => {
    let answer!: (r: Response) => void;
    fetchSpy.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    render(<EmergencyScreen />);
    await screen.findByText(SAY);
    await waitFor(() => expect(answer).toBeTruthy());
    await act(async () => mockMove({ coords: { latitude: 10.66, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() })); // 1.1 km on
    await act(async () => answer({ ok: true, json: async () => ({ display_name: 'Old Street, Port of Spain, Trinidad and Tobago' }) } as Response));
    expect(await screen.findByText(/^Last known street, less than a minute ago: Old Street, Port of Spain$/)).toBeTruthy();
    expect(screen.queryByText(/^Near /)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Send my location by message' }));
    const { message } = shareSheet.mock.calls.at(-1)![0] as { message: string };
    expect(message).not.toContain('I am near');
    expect(message).toContain('Last known street');
    expect(message).toContain('query=10.66000');
    // The look-up for the new position went out by itself.
    expect(fetchSpy.mock.calls.some((c) => String(c[0]).includes('lat=10.66000'))).toBe(true);
  });

  it('FA-04: an old position shows its age on the screen and in the message; a late, older fix never replaces a newer one', async () => {
    online();
    mockLocation.fix = { coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() - 8 * 60_000 };
    render(<EmergencyScreen />);
    expect(await screen.findByText('Last known place, 8 min ago: near Whitehall, Maraval Road, Port of Spain')).toBeTruthy();
    expect(screen.getByText(/^Old position, from .*\(8 min ago\) · within about 10 m$/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Send my location by message' }));
    expect((shareSheet.mock.calls.at(-1)![0] as { message: string }).message).toContain('My last known place, 8 min ago');
    await act(async () => mockMove({ coords: { latitude: 10.65, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() }));
    expect(await screen.findByText(HERE)).toBeTruthy();
    await act(async () => mockMove({ coords: { latitude: 10.7, longitude: -61.5, accuracy: 12 }, timestamp: Date.now() - 60_000 }));
    expect(screen.getByText(HERE)).toBeTruthy();
  });

  it('FA-04: someone lying still keeps getting fresh positions (no distance needed)', async () => {
    render(<EmergencyScreen />);
    await waitFor(() => expect(mockWatch).toHaveBeenCalledWith(expect.objectContaining({ distanceInterval: 0 })));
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

  it('FA-06: says who gets the live link before the tap; one tap starts it with exactly them; Stop is on the screen', async () => {
    mockState.active = { id: 'run1' };
    mockKept.share_people = { owner: 'me', ids: ['f7'] };
    mockFollowers = Array.from({ length: 7 }, (_, i) => ({ id: `f${i + 1}`, display_name: `Runner ${i + 1}` }));
    online();
    render(<EmergencyScreen />);
    await screen.findByText(HERE);
    expect(screen.getByText('Address: © OpenStreetMap contributors')).toBeTruthy();
    // Before anything is shared: the names, the ones left out, what closing the message does and when it ends.
    const before = await screen.findByText(/^One tap starts live sharing with Runner 7, Runner 1, Runner 2, Runner 3, Runner 4 \(one link takes 5 people; 2 more/);
    expect(before.props.children).toMatch(/even if you close that message, until you stop it, your run ends or 4 hours pass/);
    expect(screen.getByText(/Anyone who gets one of these messages, or has it forwarded, can read where you are now/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith('open_live', expect.anything());
    // One of them stops following (or is blocked) before the tap: only the others are asked for.
    mockFollowers = mockFollowers.filter((f) => f.id !== 'f2');
    fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('open_live', { p_contacts: ['f7', 'f1', 'f3', 'f4'] }));
    expect(await screen.findByText(/^Live sharing is on with Runner 7, Runner 1, Runner 3, Runner 4, until you stop it/)).toBeTruthy();
    // MR7-11: the street and a map link in the same message. MR7-12: a tappable web link.
    const { message } = shareSheet.mock.calls[0]![0] as { message: string };
    expect(message).toContain('I am near Whitehall, Maraval Road, Port of Spain');
    expect(message).toContain(`https://runlime.example/live/${share.id}`);
    expect(message).not.toContain('runlime://');
    // Already on: no second link, the same one is offered again.
    mockRpc.mockClear();
    fireEvent.press(screen.getByRole('button', { name: 'Share my location with followers' }));
    await waitFor(() => expect(shareSheet).toHaveBeenCalledTimes(2));
    expect(mockRpc).not.toHaveBeenCalledWith('open_live', expect.anything());
    fireEvent.press(screen.getByRole('button', { name: 'Stop sharing' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('close_live', { p_id: share.id }));
    expect(await screen.findByText(/Live sharing is closed/)).toBeTruthy();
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
    await screen.findByText(SAY);
    expect(await screen.findByText(/works while a run is being recorded/)).toBeTruthy(); // said before the tap
    // A tap while the last one is still being answered does nothing: the button is off and shows that it is busy. The words from
    // before that tap can still be on the screen, so each tap waits for the button, not for the words (CI run 51426112711).
    const button = () => screen.getByRole('button', { name: 'Share my location with followers' });
    const tap = async () => {
      fireEvent.press(button());
      await waitFor(() => expect(button()).toBeEnabled());
    };
    mockSlowMs = 80; // a slow phone or connection
    fireEvent.press(button());
    expect(button()).toBeDisabled();
    expect(button()).toBeBusy();
    await waitFor(() => expect(button()).toBeEnabled());
    expect(await screen.findByText(/works while a run is being recorded/)).toBeTruthy();
    mockState.active = { id: 'run1' };
    await tap();
    expect(await screen.findByText(/no approved followers/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith('open_live', expect.anything());
    mockFollowers = [{ id: 'f1', display_name: 'Runner 1' }];
    mockRpc.mockImplementation(async (fn: string) => (fn === 'open_live' ? { data: null, error: { message: 'offline' } } : raceAnswer));
    await tap();
    expect(await screen.findByText(/could not start/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Send my location by message' }));
    expect(shareSheet).toHaveBeenLastCalledWith({ message: expect.stringContaining('query=10.65000%2C-61.50000') });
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
    unmount();
    raceAnswer = { data: null, error: { message: 'offline' } };
    render(<EmergencyScreen />);
    expect(await screen.findByText('Medical tent: Beside the finish arch')).toBeTruthy();
  });

  const offline = { data: null, error: { message: 'offline' } };
  it('FA-14: the copy ends with the race’s own window (12 hours at most), is then deleted, and never stands in for another race', async () => {
    const now = Date.now();
    raceAnswer = { data: { ...race, until: new Date(now + 3 * 3600_000).toISOString() }, error: null };
    await act(async () => void (await loadRaceEmergency('e1', now)));
    raceAnswer = offline;
    expect(await loadRaceEmergency('other', now + 1000)).toBeNull();
    expect(await loadRaceEmergency('e1', now + 3 * 3600_000 - 1)).toMatchObject({ name: 'Savannah 5K', savedAt: now });
    expect(await loadRaceEmergency('e1', now + 3 * 3600_000)).toBeNull();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(mockNativeRace).toHaveBeenLastCalledWith(null);
    // An older server sends no end: 12 hours at most.
    expect(RACE_COPY_MS).toBe(12 * 3600_000);
    raceAnswer = { data: race, error: null };
    await loadRaceEmergency('e1', now);
    raceAnswer = offline;
    expect(await loadRaceEmergency('e1', now + RACE_COPY_MS)).toBeNull();
  });
  it('FA-14: a race only looked at never shows as "my race", in the app or on the lock screen', async () => {
    const now = Date.now();
    raceAnswer = { data: race, error: null };
    await loadRaceEmergency('e1', now); // opened from the race page
    expect(mockNativeRace).toHaveBeenLastCalledWith(null);
    raceAnswer = offline;
    mockRpc.mockImplementation(async () => offline); // no connection at all: my race today is unknown
    expect(await loadRaceEmergency(undefined, now + 1000)).toBeNull();
    mockState.active = { id: 'run1', link: { eventId: 'e2' } }; // running another race
    expect(await loadRaceEmergency(undefined, now + 1000)).toBeNull();
  });
  it('FA-14: my own race works without a connection, says it is a saved copy, and goes when the race is off, at sign-out or at opening', async () => {
    const now = Date.now();
    raceAnswer = { data: race, error: null };
    mockState.active = { id: 'run1', link: { eventId: 'e1' } };
    await loadRaceEmergency(undefined, now);
    expect(JSON.parse(mockNativeRace.mock.calls.at(-1)![0] as string)).toMatchObject({ name: 'Savannah 5K' });
    raceAnswer = offline;
    render(<EmergencyScreen />);
    expect(await screen.findByText(/^Saved on this phone at .* it may have changed\.$/)).toBeTruthy();
    raceAnswer = { data: null, error: null }; // cancelled, moved to another day, or details removed
    expect(await loadRaceEmergency(undefined, now + 1000)).toBeNull();
    expect(mockNativeRace).toHaveBeenLastCalledWith(null);
    raceAnswer = offline;
    expect(await loadRaceEmergency(undefined, now + 2000)).toBeNull();
    for (const gone of [forgetRaceEmergency, () => tidyRaceEmergency(now + RACE_COPY_MS)]) {
      raceAnswer = { data: race, error: null };
      await loadRaceEmergency(undefined, now);
      expect(await AsyncStorage.getAllKeys()).toHaveLength(1);
      await gone();
      expect(await AsyncStorage.getAllKeys()).toEqual([]);
      expect(mockNativeRace).toHaveBeenLastCalledWith(null);
    }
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
  it('FA-04: follows the same rules as the app: the street leads, an old position shows its age, no written coordinates', () => {
    expect(kotlin).toContain(`OLD_PLACE_MS = ${String(OLD_PLACE_MS).replace(/000$/, '_000')}L`);
    expect(kotlin).toContain(`SAME_STREET_M = ${SAME_STREET_M}f`);
    expect(kotlin).toContain(`"${SAY}"`);
    expect(kotlin).toContain('Last known place, ${ago(age)}: near $street');
    expect(kotlin).not.toMatch(/"North"|"South"|read out the numbers/);
    expect(kotlin).toContain('requestLocationUpdates(p, 5_000L, 0f');
    expect(kotlin).toContain('file(context).delete() // past');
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
