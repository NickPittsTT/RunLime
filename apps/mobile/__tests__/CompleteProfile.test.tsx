import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import CompleteProfileScreen from '../app/complete-profile';

// Message 2026-12-12-03 §2f B3 (LEGAL) and B9.
let mockPassedDob: string | null = null;
const mockApp: { onSignOut: () => Promise<void> } = { onSignOut: async () => undefined };
const mockSignOut = jest.fn(() => mockApp.onSignOut());
const mockLegal = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/state/session', () => ({
  useSession: () => ({ passedDob: mockPassedDob, setPassedDob: jest.fn(), refreshProfile: jest.fn(), signOut: mockSignOut }),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: () => ({ select: () => ({ in: () => ({ order: () => mockLegal() }) }) }),
  },
}));
jest.mock('@/lib/regions', () => ({ useAreas: () => ({ areas: [], error: null }) }));
jest.mock('@/lib/legalLinks', () => ({ openWebPage: jest.fn() }));
// The area picker is not under test: choose a valid area id as soon as it renders.
jest.mock('@/components/AreaPicker', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    AreaPicker: ({ onChange }: { onChange: (id: string) => void }) => {
      useEffect(() => onChange('00000000-0000-4000-8000-000000000001'), []);
      return null;
    },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const LEGAL_OK = { data: [{ slug: 'terms', version: 't-1' }, { slug: 'privacy', version: 'p-1' }], error: null };

/** Like the real app: signing out removes the complete-profile screen (Stack.Protected guard). */
function App() {
  const [signedIn, setSignedIn] = useState(true);
  useEffect(() => {
    mockApp.onSignOut = async () => {
      await new Promise((r) => setTimeout(r, 0));
      seenAtSignOut.notice = screen.queryByText(/can.t create a RunLime account/) !== null;
      seenAtSignOut.flag = await AsyncStorage.getItem('runlime.ageBlockedAt');
      setSignedIn(false);
    };
  });
  return signedIn ? <CompleteProfileScreen /> : <Text>signed out</Text>;
}
const seenAtSignOut: { notice: boolean; flag: string | null } = { notice: false, flag: null };

beforeAll(async () => {
  mockLegal.mockResolvedValue(LEGAL_OK);
  mockPassedDob = '1990-01-01';
  render(<CompleteProfileScreen />);
  await screen.findByText(/A few details/, {}, { timeout: 60_000 });
  cleanup();
}, 60_000);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  seenAtSignOut.notice = false;
  seenAtSignOut.flag = null;
  mockLegal.mockResolvedValue(LEGAL_OK);
  mockRpc.mockResolvedValue({ data: { status: 'blocked' }, error: null });
});

describe('complete profile', () => {
  it('B3: an under-18 after Google/Apple sign-in sees the notice before signing out, and the block is recorded', async () => {
    mockPassedDob = null;
    render(<App />);
    fireEvent.changeText(await screen.findByLabelText('Day'), '1');
    fireEvent.changeText(screen.getByLabelText('Month'), '1');
    fireEvent.changeText(screen.getByLabelText('Year'), String(new Date().getFullYear() - 14));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Continue' })));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    await screen.findByText('signed out');
    expect(seenAtSignOut.notice).toBe(true); // the notice was on screen when sign-out started
    expect(seenAtSignOut.flag).not.toBeNull(); // the signed-out first screen keeps showing it
  });

  it('B3: the server says blocked at Create my account → notice first, then sign out', async () => {
    mockPassedDob = '1990-01-01'; // the client schema already refuses under-18 dates; the server has the final say
    render(<App />);
    fireEvent.changeText(await screen.findByLabelText('Display name'), 'Sam');
    fireEvent.press(screen.getByRole('checkbox'));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Create my account' })));
    await screen.findByText('signed out');
    expect(seenAtSignOut.notice).toBe(true);
    expect(seenAtSignOut.flag).not.toBeNull();
  });

  it('B9: Terms/Privacy versions fail to load → error with Try again, no account created; retry loads them', async () => {
    mockPassedDob = '1990-01-01';
    mockLegal.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    render(<CompleteProfileScreen />);
    expect(await screen.findByText(/Could not load the Terms of Use and Privacy Policy. Check your connection/)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Display name'), 'Sam');
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.press(screen.getByRole('button', { name: 'Create my account' }));
    expect(mockRpc).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Try again' })));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull());
    expect(mockLegal).toHaveBeenCalledTimes(2);
  });

  it('B9: a published version missing is treated as an error, never as "unpublished"', async () => {
    mockPassedDob = '1990-01-01';
    mockLegal.mockResolvedValueOnce({ data: [{ slug: 'terms', version: 't-1' }], error: null });
    render(<CompleteProfileScreen />);
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
