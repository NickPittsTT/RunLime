import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import InboxScreen from '../app/(app)/inbox';
import NotificationSettingsScreen from '../app/(app)/notification-settings';
import NotificationsExplainer from '../app/(app)/notifications-explainer';
import SmartAlerts from '../app/(app)/smart-alerts';
import { TopBar } from '../src/components/TopBar';
import { useUnreadCount } from '../src/lib/notifications';
import { queryMock as mockQueryMock } from '../test-utils/races';

const mockPush = jest.fn();
const mockRpc = jest.fn();
const mockUpsert = jest.fn();
let mockRows: unknown[] = [];
let mockSettings: unknown = null;
let mockError: unknown = null;
let mockCount: number | null = 0;
let mockSaveError: unknown = null;
let mockReject = false;
let mockArrived: (() => void) | undefined;
jest.mock('expo-notifications', () => ({ addNotificationReceivedListener: (f: () => void) => { mockArrived = f; return { remove: () => { mockArrived = undefined; } }; } }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'premium.enabled': false }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(cb, [cb]);
  },
  Stack: { Screen: () => null },
}));
const mockPushStatus = jest.fn(async () => 'off');
const mockEnable = jest.fn();
const mockOffered = jest.fn();
jest.mock('@/lib/push', () => ({ pushStatus: () => mockPushStatus(), syncPushRegistration: () => mockPushStatus(), openSystemSettings: jest.fn(), enablePush: (u: string) => mockEnable(u), markPushOffered: (u: string) => mockOffered(u) }));
jest.mock('@/state/session', () => ({ useSession: () => ({ profile: { id: 'u1' } }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: (t: string) =>
      t === 'notification_settings'
        ? Object.assign(mockQueryMock({ data: mockSettings, error: mockError }), mockReject ? { maybeSingle: () => Promise.reject(new Error('offline')) } : {}, { upsert: (...a: unknown[]) => (mockUpsert(...a), Promise.resolve({ error: mockSaveError })) })
        : mockQueryMock({ data: mockRows, error: mockError, count: mockCount } as { data: unknown; error: unknown }),
  },
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const n = (id: string, kind: string, title: string, data: Record<string, string>, read = false) => ({
  id, kind, title, body: '', data, created_at: new Date(Date.now() - 5 * 60000).toISOString(), read_at: read ? new Date().toISOString() : null,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockError = null; mockReject = false; mockSaveError = null; mockCount = 0; mockSettings = null;
  mockRpc.mockResolvedValue({ data: null, error: null });
});

describe('notification inbox (M21)', () => {
  it('lists notifications (unread first-class), opens the race and marks it read', async () => {
    mockRows = [n('n1', 'race_postponed', 'Savannah 5K is postponed to Sat 15 Nov 2031, 6:30 am', { event_id: 'r1' }), n('n2', 'follow_accepted', 'Kim approved your follow request', { person_id: 'p1' }, true)];
    render(<InboxScreen />);
    expect(await screen.findByText('1 unread')).toBeTruthy();
    expect(screen.getAllByTestId('unread-dot')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: /^Unread\. Savannah 5K is postponed to Sat 15 Nov 2031, 6:30 am/ }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/race/[id]', params: { id: 'r1' } }));
    expect(mockRpc).toHaveBeenCalledWith('mark_notifications_read', { p_ids: ['n1'] });
    expect(screen.getByText('All caught up')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^Kim approved/ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/person/[id]', params: { id: 'p1' } });
  });

  it('mark all as read; a follow request opens Followers', async () => {
    mockRows = [n('a', 'follow_request', 'Sam asked to follow you', { person_id: 'p2' }), n('b', 'club_approved', "You're now a member of Milers", { club_id: 'c1' })];
    render(<InboxScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Mark all as read' }));
    expect(mockRpc).toHaveBeenCalledWith('mark_notifications_read', { p_ids: null });
    fireEvent.press(screen.getByRole('button', { name: /Sam asked to follow you/ }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/people' }));
  });

  it('empty state', async () => {
    mockRows = [];
    render(<InboxScreen />);
    expect(await screen.findByText(/No notifications yet/)).toBeTruthy();
  });

  it('the bell shows the unread count', () => {
    render(<TopBar title="Races" unread={3} onMenu={jest.fn()} onBell={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Notifications, 3 unread' })).toBeTruthy();
    expect(screen.getByTestId('bell-badge')).toBeTruthy();
  });
});

describe('notification settings', () => {
  it('phone notifications off: offers the explainer (never the system prompt directly)', async () => {
    mockSettings = null;
    render(<NotificationSettingsScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Turn on phone notifications' }));
    expect(mockPush).toHaveBeenCalledWith('/notifications-explainer');
  });

  it('allowed but this phone not connected: says so and offers Try again (not "On")', async () => {
    mockSettings = null;
    mockPushStatus.mockResolvedValueOnce('unavailable').mockResolvedValueOnce('on');
    render(<NotificationSettingsScreen />);
    expect(await screen.findByText(/couldn.t be connected for phone notifications/)).toBeTruthy();
    expect(screen.queryByText('Phone notifications: On')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Phone notifications: On')).toBeTruthy();
  });

  it('all on by default; turning one off saves to the account', async () => {
    mockSettings = null;
    render(<NotificationSettingsScreen />);
    const sw = await screen.findByRole('switch', { name: 'Updates from race organisers' });
    expect(sw.props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(sw);
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(mockUpsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u1', organiser_messages: false, race_changes: true }), { onConflict: 'user_id' });
  });
});

describe('notifications explainer (M10, Android 13+ permission)', () => {
  it('explains first; the system prompt comes only from "Turn on notifications"', async () => {
    mockEnable.mockResolvedValue('on');
    render(<NotificationsExplainer />);
    expect(screen.getByText('Get race updates on your phone?')).toBeTruthy();
    expect(mockEnable).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Turn on notifications' }));
    expect(await screen.findByText('Notifications are on.')).toBeTruthy();
    expect(mockEnable).toHaveBeenCalledWith('u1');
  });
  it('denied: points to phone settings; build without Firebase: inbox still works', async () => {
    mockEnable.mockResolvedValueOnce('denied');
    render(<NotificationsExplainer />);
    fireEvent.press(screen.getByRole('button', { name: 'Turn on notifications' }));
    expect(await screen.findByRole('button', { name: 'Open phone settings' })).toBeTruthy();
  });
  it('"Not now" remembers the choice and does not prompt', () => {
    render(<NotificationsExplainer />);
    fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(mockOffered).toHaveBeenCalledWith('u1');
    expect(mockEnable).not.toHaveBeenCalled();
  });
});

// IR-N03 (independent review 2026-12-25-01), owner's Part C item 9.
describe('the bell and the inbox stay up to date', () => {
  let front: ((s: string) => void) | undefined;
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (s: string) => void) => { front = f; return { remove: () => { front = undefined; } }; }) as never);
  });
  afterEach(() => jest.restoreAllMocks());
  const Bell = () => <TopBar title="Races" {...useUnreadCount()} onMenu={jest.fn()} onBell={jest.fn()} />;
  const bell = (name: string) => screen.findByRole('button', { name });

  it('an open inbox gets a new notice when it arrives, and when RunLime comes to the front', async () => {
    mockRows = [];
    render(<InboxScreen />);
    expect(await screen.findByText('All caught up')).toBeTruthy();
    mockRows = [n('n1', 'race_postponed', 'Race one is postponed', {})];
    act(() => mockArrived!());
    expect(await screen.findByText('Race one is postponed')).toBeTruthy();
    mockRows = [n('n2', 'race_cancelled', 'Race two is cancelled', {}), ...mockRows];
    act(() => front!('active'));
    expect(await screen.findByText('Race two is cancelled')).toBeTruthy();
    expect(screen.getByText('2 unread')).toBeTruthy();
    screen.unmount();
    expect(mockArrived).toBeUndefined();
    expect(front).toBeUndefined();
  });
  it('a failed check keeps the list, says that it may be out of date, and never says "All caught up"', async () => {
    mockRows = [n('n1', 'race_postponed', 'Race one is postponed', {}, true)];
    render(<InboxScreen />);
    expect(await screen.findByText('All caught up')).toBeTruthy();
    mockError = { message: 'offline' };
    act(() => front!('active'));
    expect(await screen.findByText(/This list may be out of date/)).toBeTruthy();
    expect(screen.getByText('Race one is postponed')).toBeTruthy();
    expect(screen.queryByText('All caught up')).toBeNull();
    mockError = null;
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('All caught up')).toBeTruthy();
  });
  it('the first load fails: no "All caught up" either', async () => {
    mockError = { message: 'offline' };
    render(<InboxScreen />);
    expect(await screen.findByText(/Could not load notifications/)).toBeTruthy();
    expect(screen.queryByText('All caught up')).toBeNull();
  });
  it('a read that the server did not get is unread again', async () => {
    mockRows = [n('n1', 'x', 'Race one is postponed', {})];
    mockRpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    render(<InboxScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Mark all as read' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalled());
    expect(await screen.findByText('1 unread')).toBeTruthy();
  });
  it('the bell: counts again when a notice arrives; a failed check keeps the last number and says so', async () => {
    mockCount = 1;
    render(<Bell />);
    expect(await bell('Notifications, 1 unread')).toBeTruthy();
    mockCount = 2;
    act(() => mockArrived!());
    expect(await bell('Notifications, 2 unread')).toBeTruthy();
    mockError = { message: 'offline' };
    await act(async () => front!('active'));
    expect(await bell('Notifications, 2 unread, could not check for new ones')).toBeTruthy();
    expect(screen.getByText('2?')).toBeTruthy();
    mockError = null; mockCount = 0;
    await act(async () => front!('active'));
    expect(await bell('Notifications')).toBeTruthy();
  });
  it('PC-2: a check that fails after "nothing new" shows a question mark until one works', async () => {
    render(<Bell />);
    expect(await bell('Notifications')).toBeTruthy();
    mockError = { message: 'offline' };
    await act(async () => front!('active'));
    expect(await bell('Notifications, could not check for new ones')).toBeTruthy();
    expect(screen.getByTestId('bell-unknown')).toBeTruthy();
    mockError = null;
    await act(async () => front!('active'));
    expect(await bell('Notifications')).toBeTruthy();
    expect(screen.queryByTestId('bell-unknown')).toBeNull();
  });
  it('the bell: a first check that fails shows a question mark, not nothing', async () => {
    mockError = { message: 'offline' };
    render(<Bell />);
    expect(await bell('Notifications, could not check for new ones')).toBeTruthy();
    expect(screen.getByTestId('bell-unknown')).toBeTruthy();
  });
});

// Q27, IR-N07, IR-N08; owner's Part C item 6.
describe('new-race alerts: All, Only my preferences, Off', () => {
  const on = (k: string) => screen.getByTestId(`race-alerts-${k}`).props.accessibilityState.checked as boolean;
  it.each([['from the calendar', SmartAlerts], ['in Notification settings', NotificationSettingsScreen]])('%s: All without saved settings, saved on tap, future races only', async (_, Show) => {
    render(<Show />);
    await screen.findByTestId('race-alerts');
    expect([on('all'), on('preferences'), on('off')]).toEqual([true, false, false]);
    expect(screen.getByLabelText('Registration deadline reminders').props.value).toBe(true);
    expect(screen.getByText(/from now on\. Races already on the calendar are not announced/)).toBeTruthy();
    expect(screen.queryByText('Choose areas and distances')).toBeNull();
    fireEvent.press(screen.getByTestId('race-alerts-preferences'));
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(mockUpsert).toHaveBeenLastCalledWith({ user_id: 'u1', smart_races: true, smart_races_scope: 'preferences', smart_deadlines: true }, { onConflict: 'user_id' });
    expect(screen.getByText('For races that match your areas and distances.')).toBeTruthy();
    fireEvent.press(screen.getByText('Choose areas and distances'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/onboarding', params: { edit: '1' } });
    fireEvent.press(screen.getByTestId('race-alerts-off'));
    await waitFor(() => expect(mockUpsert).toHaveBeenLastCalledWith({ user_id: 'u1', smart_races: false, smart_races_scope: 'preferences', smart_deadlines: true }, { onConflict: 'user_id' }));
    fireEvent(screen.getByLabelText('Registration deadline reminders'), 'valueChange', false);
    await waitFor(() => expect(mockUpsert).toHaveBeenLastCalledWith(expect.objectContaining({ smart_races: false, smart_deadlines: false }), { onConflict: 'user_id' }));
  });
  it('shows what was saved before', async () => {
    mockSettings = { smart_races: false, smart_deadlines: false, smart_races_scope: 'all' };
    render(<SmartAlerts />);
    await screen.findByTestId('race-alerts');
    expect([on('all'), on('preferences'), on('off')]).toEqual([false, false, true]);
  });
  it('a save that fails goes back to what is stored and says so', async () => {
    mockSaveError = { message: 'offline' };
    render(<SmartAlerts />);
    fireEvent.press(await screen.findByTestId('race-alerts-off'));
    expect(await screen.findByText(/Could not save\. Your alerts have not changed/)).toBeTruthy();
    expect(on('all')).toBe(true);
  });
  it('quick taps: the last one is what is stored', async () => {
    render(<SmartAlerts />);
    fireEvent.press(await screen.findByTestId('race-alerts-off'));
    fireEvent.press(screen.getByTestId('race-alerts-preferences'));
    fireEvent.press(screen.getByTestId('race-alerts-all'));
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(mockUpsert).toHaveBeenLastCalledWith(expect.objectContaining({ smart_races: true, smart_races_scope: 'all' }), { onConflict: 'user_id' });
    expect(on('all')).toBe(true);
  });
  it('settings that could not be loaded are not shown as a choice', async () => {
    mockError = { message: 'offline' };
    render(<SmartAlerts />);
    expect(await screen.findByTestId('race-alerts-failed')).toBeTruthy();
    expect(screen.queryByTestId('race-alerts-off')).toBeNull();
    mockError = null;
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('race-alerts-off')).toBeTruthy();
  });
});

// IR12-03 (independent review 2026-12-25-02).
describe('notification choices that could not be loaded', () => {
  const row = { race_changes: true, reminders: true, organiser_messages: true, follows: true, clubs: true, photo_comments: false, photo_likes: false };
  it.each([['answers with an error', () => { mockError = { message: 'offline' }; }], ['is rejected', () => { mockReject = true; }]])('the read %s: says so, no switches and no Save; Try again keeps the choices already made', async (_, breakIt) => {
    mockSettings = row;
    breakIt();
    render(<NotificationSettingsScreen />);
    expect(await screen.findByTestId('settings-failed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Clubs' })).toBeNull();
    mockError = null; mockReject = false;
    // New-race alerts have a Try again of their own.
    for (const b of screen.getAllByRole('button', { name: 'Try again' })) fireEvent.press(b);
    fireEvent.press(await screen.findByRole('switch', { name: 'Clubs' }));
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(mockUpsert).toHaveBeenCalledWith({ user_id: 'u1', ...row, clubs: false }, { onConflict: 'user_id' });
  });
});

// IR12-04: the bell counts every unread notice, the list shows the newest 100.
describe('more unread notices than the inbox lists', () => {
  const many = (total: number) => { mockRows = Array.from({ length: Math.min(total, 100) }, (_, i) => n(`m${i}`, 'x', `Notice ${i}.`, {}, true)); };
  it.each([[99, 'All caught up', false], [100, '1 unread', true], [101, '1 unread', true], [250, '1 unread', true]])('%i notices, only the oldest unread when it is not listed', async (total, text, button) => {
    many(total);
    mockCount = total === 99 ? 0 : 1;
    render(<InboxScreen />);
    expect(await screen.findByText(text)).toBeTruthy();
    expect(!!screen.queryByRole('button', { name: 'Mark all as read' })).toBe(button);
  });
  it('opening one counts down from the full number; Mark all as read clears it', async () => {
    many(250);
    mockRows[0] = n('m0', 'x', 'Notice 0.', { event_id: 'r1' });
    mockCount = 150;
    render(<InboxScreen />);
    expect(await screen.findByText('150 unread')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^Unread\. Notice 0\./ }));
    expect(await screen.findByText('149 unread')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mark all as read' }));
    expect(await screen.findByText('All caught up')).toBeTruthy();
    expect(mockRpc).toHaveBeenLastCalledWith('mark_notifications_read', { p_ids: null });
  });
  it('the count could not be read: says so, never "All caught up"', async () => {
    many(250);
    mockCount = null;
    render(<InboxScreen />);
    expect(await screen.findByText('Could not count your unread notifications')).toBeTruthy();
    expect(screen.queryByText('All caught up')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeTruthy();
  });
});
