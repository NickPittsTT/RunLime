/** MR7-15: what happens to runs when the signed-in account changes without the Sign out button. */
import { act, render, waitFor } from '@testing-library/react-native';
import { SessionProvider } from '@/state/session';

const mockLog: string[] = [];
let mockActive: { owner?: string | null } | null = null;
let mockEmit: (event: string, s: unknown) => void = () => undefined;
let mockSession: unknown = null;
let mockProfile: unknown = { id: 'x', display_name: 'X' };
jest.mock('@/lib/runDb', () => ({
  getState: () => mockActive,
  setRunOwner: (u: string | null) => void mockLog.push(`owner ${u}`),
  signOutRuns: jest.fn(),
}));
jest.mock('@/lib/tracker', () => ({ endRecordingForSignOut: async () => void mockLog.push('end and keep the recording') }));
jest.mock('@/lib/runSync', () => ({ syncRuns: async () => void mockLog.push('upload waiting runs') }));
jest.mock('@/lib/push', () => ({ disablePushForThisPhone: jest.fn(), retryPendingUnregister: async () => undefined }));
jest.mock('@/lib/supabase', () => ({
  savedSignIn: async () => null,
  renewNow: jest.fn(),
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: mockSession } }),
      onAuthStateChange: (cb: typeof mockEmit) => ((mockEmit = (event, s) => { mockSession = s; cb(event, s); }), { data: { subscription: { unsubscribe: jest.fn() } } }),
    },
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: mockProfile, error: null }) }) }),
  },
}));

const session = (id: string) => ({ user: { id }, access_token: id });
beforeEach(async () => {
  mockActive = null;
  mockProfile = { id: 'x', display_name: 'X' };
  render(<SessionProvider>{null}</SessionProvider>);
  await act(async () => undefined);
  mockLog.length = 0;
}, 60_000);

it('another account signs in during a recording: it is ended and kept first, then the runs change hands', async () => {
  mockActive = { owner: 'A' };
  await act(async () => mockEmit('SIGNED_OUT', null));
  expect(mockLog).toEqual(['owner null']); // the sign-in expired: recording goes on
  await act(async () => mockEmit('SIGNED_IN', session('B')));
  expect(mockLog.slice(1, 3)).toEqual(['end and keep the recording', 'owner B']);
});

it('the same account signs back in: recording goes on', async () => {
  mockActive = { owner: 'A' };
  await act(async () => mockEmit('SIGNED_IN', session('A')));
  expect(mockLog).not.toContain('end and keep the recording');
});

it('waiting runs upload as soon as the account is ready, and not before it has a profile', async () => {
  mockProfile = null;
  await act(async () => mockEmit('SIGNED_IN', session('A')));
  expect(mockLog).not.toContain('upload waiting runs');
  mockProfile = { id: 'B', display_name: 'B' };
  await act(async () => mockEmit('SIGNED_IN', session('B')));
  await waitFor(() => expect(mockLog).toContain('upload waiting runs'));
});
