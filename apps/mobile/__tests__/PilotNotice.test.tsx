import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import PilotNoticeScreen from '../app/(app)/pilot-notice';
import { loadPilotStatus, resetPilotCache } from '@/lib/pilot';

const mockReplace = jest.fn();
const mockSignOut = jest.fn(async () => undefined);
const mockRpc = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ signOut: mockSignOut, session: { user: { id: 'me' } } }) }));
jest.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
jest.mock('@/lib/runDb', () => ({ runOwner: () => 'me', getKept: () => null, setKept: () => undefined, getState: () => null }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const notice = {
  title: "You're testing RunLime",
  intro: 'Thanks for helping us test.',
  points: ['This is a test version.', 'The legal documents are drafts.'],
  tick: 'I understand this is a test under draft terms and agree to take part.',
};

beforeAll(async () => {
  // Warm-up render (RN lazy requires), as in the other suites.
  mockRpc.mockResolvedValue({ data: { required: false }, error: null });
  render(<PilotNoticeScreen />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
});

beforeEach(() => {
  jest.clearAllMocks();
  resetPilotCache();
});

describe('pilot notice (6.0, D11)', () => {
  it('shows the text from settings; Continue stays off until the box is ticked; ticking records the version', async () => {
    mockRpc.mockImplementation(async (fn: string) =>
      fn === 'pilot_notice' ? { data: { required: true, version: 'pilot-v1', notice }, error: null } : { data: null, error: null },
    );
    render(<PilotNoticeScreen />);
    expect(await screen.findByText("You're testing RunLime")).toBeTruthy();
    expect(screen.getByText('The legal documents are drafts.')).toBeTruthy();
    const cont = screen.getByRole('button', { name: 'Continue' });
    fireEvent.press(cont);
    expect(mockRpc).not.toHaveBeenCalledWith('accept_pilot_notice', expect.anything());
    fireEvent.press(screen.getByTestId('pilot-tick'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('accept_pilot_notice', { p_version: 'pilot-v1' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });

  it('FA-08: one account accepting never answers for another', async () => {
    mockRpc.mockResolvedValue({ data: { required: false }, error: null });
    await loadPilotStatus('a');
    mockRpc.mockResolvedValue({ data: { required: true, version: 'pilot-v2', notice }, error: null });
    expect(await loadPilotStatus('b')).toMatchObject({ required: true, version: 'pilot-v2' });
  });
  it('offers Sign out instead of accepting', async () => {
    mockRpc.mockResolvedValue({ data: { required: true, version: 'pilot-v1', notice }, error: null });
    render(<PilotNoticeScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    // IR-01: nothing waiting to upload, so it signs out without asking.
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  });

  it('never blocks the app when the check fails (offline)', async () => {
    mockRpc.mockRejectedValue(new Error('offline'));
    await expect(loadPilotStatus("a")).resolves.toEqual({ required: false });
  });
});
