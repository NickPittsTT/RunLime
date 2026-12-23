import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ActivityNoticeScreen from '../app/(app)/activity-notice';
import CompleteProfileScreen from '../app/complete-profile';
import { loadActivityStatus, resetActivityCache, signupActivityNotice } from '@/lib/activityNotice';

// Phase 7 Coach v1 (owner message 2026-12-21-06 §5, map C-22): every account ticks the activity notice.
const mockReplace = jest.fn();
const mockSignOut = jest.fn(async () => undefined);
const mockRpc = jest.fn();
const mockLegal = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock('@/state/session', () => ({
  useSession: () => ({ passedDob: '1990-01-01', setPassedDob: jest.fn(), refreshProfile: jest.fn(), signOut: mockSignOut, session: { user: { id: 'me' } } }),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: () => ({ select: () => ({ in: () => ({ order: () => mockLegal() }) }) }),
  },
}));
const TICK = 'I understand RunLime\'s training plans, Coach and activity features are general suggestions, not medical advice, and I take part at my own risk';
const notice = { title: 'Training plans and Coach', body: 'RunLime is not a doctor or medical service.', tick: TICK };
let mockSettings: Record<string, unknown> | null = { 'activity.notice_version': 'activity-v1', 'activity.notice': notice };
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => mockSettings }));
jest.mock('@/lib/regions', () => ({ useAreas: () => ({ areas: [], error: null }) }));
jest.mock('@/lib/legalLinks', () => ({ openWebPage: jest.fn() }));
jest.mock('@/components/AreaPicker', () => {
  const { useEffect } = jest.requireActual('react');
  return { AreaPicker: ({ onChange }: { onChange: (id: string) => void }) => {
    useEffect(() => onChange('00000000-0000-4000-8000-000000000001'), []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  } };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: jest.requireActual('react-native').View }));

beforeAll(async () => {
  mockRpc.mockResolvedValue({ data: { required: false }, error: null });
  render(<ActivityNoticeScreen />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  cleanup();
}, 60_000);
beforeEach(() => {
  jest.clearAllMocks();
  resetActivityCache();
  mockLegal.mockResolvedValue({ data: [{ slug: 'terms', version: 't-1' }, { slug: 'privacy', version: 'p-1' }], error: null });
  mockSettings = { 'activity.notice_version': 'activity-v1', 'activity.notice': notice };
});

describe('activity notice: existing accounts, once on the next open', () => {
  it('Continue stays off until ticked; ticking records the shown version', async () => {
    mockRpc.mockImplementation(async (fn: string) =>
      fn === 'activity_notice' ? { data: { required: true, version: 'activity-v1', notice }, error: null } : { data: null, error: null });
    render(<ActivityNoticeScreen />);
    expect(await screen.findByText('Training plans and Coach')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(mockRpc).not.toHaveBeenCalledWith('accept_activity_notice', expect.anything());
    fireEvent.press(screen.getByTestId('activity-tick'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('accept_activity_notice', { p_version: 'activity-v1' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });
  it('FA-08: one account accepting never answers for another, and a new text is asked for within minutes', async () => {
    mockRpc.mockResolvedValue({ data: { required: false }, error: null });
    await loadActivityStatus('a');
    await loadActivityStatus('a');
    expect(mockRpc).toHaveBeenCalledTimes(1);
    mockRpc.mockResolvedValue({ data: { required: true, version: 'activity-v2', notice }, error: null });
    expect(await loadActivityStatus('b')).toMatchObject({ required: true, version: 'activity-v2' });
    const later = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60_000);
    expect(await loadActivityStatus('a')).toMatchObject({ required: true });
    later.mockRestore();
  });
  it('FA-07: a text that changed while it was shown is shown again, unticked', async () => {
    let version = 'activity-v1';
    mockRpc.mockImplementation(async (fn: string) => {
      if (fn === 'activity_notice') return { data: { required: true, version, notice: { ...notice, body: `Text ${version}` } }, error: null };
      version = 'activity-v2';
      return { data: null, error: { message: 'changed' } };
    });
    render(<ActivityNoticeScreen />);
    fireEvent.press(await screen.findByTestId('activity-tick'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Text activity-v2')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(mockRpc.mock.calls.filter(([fn]) => fn === 'accept_activity_notice')).toHaveLength(1);
  });
  it('never blocks the app when the check fails (asked again next time)', async () => {
    mockRpc.mockRejectedValue(new Error('offline'));
    await expect(loadActivityStatus("a")).resolves.toEqual({ required: false });
  });
  it('Home sends a person who has not ticked it to the notice', () => {
    const home = readFileSync(join(__dirname, '..', 'app/(app)/index.tsx'), 'utf8');
    expect(home).toMatch(/loadActivityStatus\(profileId\)\.then\(\(activity\) => \{\s*if \(active && activity\.required\) \{\s*router\.replace\('\/activity-notice'\)/);
  });
});

describe('activity notice at sign-up', () => {
  it('reads the tick and version from public settings', () => {
    expect(signupActivityNotice(mockSettings)).toEqual({ version: 'activity-v1', notice });
    expect(signupActivityNotice({})).toBeNull();
  });
  it('the tick is required, and is recorded once the account exists', async () => {
    mockRpc.mockImplementation(async (fn: string) => ({ data: fn === 'complete_signup' ? { status: 'ok' } : null, error: null }));
    render(<CompleteProfileScreen />);
    fireEvent.changeText(await screen.findByLabelText('Display name'), 'Sam');
    fireEvent.press(screen.getByRole('checkbox', { name: 'I accept the Terms of Use and Privacy Policy' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create my account' })).toBeEnabled());
    fireEvent.press(screen.getByRole('button', { name: 'Create my account' }));
    expect(await screen.findByText('Please tick the training and Coach notice to continue.')).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith('complete_signup', expect.anything());
    fireEvent.press(screen.getByTestId('signup-activity-tick'));
    fireEvent.press(screen.getByRole('button', { name: 'Create my account' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('accept_activity_notice', { p_version: 'activity-v1' }));
    const order = mockRpc.mock.calls.map(c => c[0]);
    expect(order.indexOf('complete_signup')).toBeLessThan(order.indexOf('accept_activity_notice'));
  });
  it('FA-07: Terms published meanwhile are loaded, and have to be accepted again', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'The Terms of Use or Privacy Policy changed. Please read them again, then accept.' } });
    render(<CompleteProfileScreen />);
    fireEvent.changeText(await screen.findByLabelText('Display name'), 'Sam');
    const accept = () => screen.getByRole('checkbox', { name: 'I accept the Terms of Use and Privacy Policy' });
    fireEvent.press(accept());
    fireEvent.press(screen.getByTestId('signup-activity-tick'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create my account' })).toBeEnabled());
    mockLegal.mockResolvedValue({ data: [{ slug: 'terms', version: 't-2' }, { slug: 'privacy', version: 'p-1' }], error: null });
    fireEvent.press(screen.getByRole('button', { name: 'Create my account' }));
    expect(await screen.findByText(/changed\. Please read them again/)).toBeTruthy();
    expect(accept()).not.toBeChecked();
    fireEvent.press(accept());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create my account' })).toBeEnabled());
    fireEvent.press(screen.getByRole('button', { name: 'Create my account' }));
    await waitFor(() => expect(mockRpc).toHaveBeenLastCalledWith('complete_signup', expect.objectContaining({ p_terms_version: 't-2' })));
  });
});
