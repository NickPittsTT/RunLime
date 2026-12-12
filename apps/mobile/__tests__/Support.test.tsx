import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SupportScreen from '../app/(app)/support';
import LegalScreen from '../app/(app)/legal';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockRpc = jest.fn(async () => ({ data: 'id-1', error: null }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.2.3', extra: {} } }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'support.reply_days': 2 }), settingNumber: (s: Record<string, unknown>, k: string, f: number) => Number(s[k] ?? f) }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => (mockRpc as jest.Mock)(...a) } }));

beforeAll(() => {
  render(<SupportScreen />); // warm-up render (RN lazy requires)
});
beforeEach(() => jest.clearAllMocks());

describe('Contact support (6.0, D12)', () => {
  it('Help & legal links to it', () => {
    render(<LegalScreen />);
    fireEvent.press(screen.getByText('Contact support'));
    expect(mockPush).toHaveBeenCalledWith('/support');
  });

  it('needs a topic and a message, then sends them with the app version and platform', async () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Choose what your message is about.')).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('radio', { name: 'Something isn’t working' }));
    fireEvent.changeText(screen.getByLabelText('Your message'), 'The map did not load');
    fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('submit_support_request', {
        p_topic: 'problem',
        p_message: 'The map did not load',
        p_app_version: '1.2.3',
        p_platform: expect.stringMatching(/^(android|ios)$/),
      }),
    );
    expect(await screen.findByText('Thank you. Your message was sent.')).toBeTruthy();
    expect(screen.getByText(/within 2 working days/)).toBeTruthy();
  });
});
