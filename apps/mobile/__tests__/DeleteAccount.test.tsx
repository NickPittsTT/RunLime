import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import DeleteAccountScreen from '../app/(app)/delete-account';

const mockCalls: string[] = [];
const mockFiles: Record<string, boolean> = {};
const mockStep = (name: string) => async () => (mockCalls.push(name), mockFiles[name] ?? true);
jest.mock('@/lib/profilePhoto', () => ({ removePhoto: () => mockStep('avatar')() }));
jest.mock('@/lib/photos', () => ({ deleteAllPhotos: () => mockStep('photos')() }));
jest.mock('@/lib/chat', () => ({ deleteAllChatImages: () => mockStep('chat')() }));
jest.mock('@/lib/feedback', () => ({ deleteAllFeedbackScreenshots: () => mockStep('feedback')() }));
jest.mock('@/lib/runDb', () => ({ wipeAccountRuns: () => void mockCalls.push('runs') }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: async (fn: string) => (mockCalls.push(fn), { error: null }) } }));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'me' } }, signOut: async () => void mockCalls.push('sign out') }) }));

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
const remove = async () => {
  render(<DeleteAccountScreen />);
  fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
  fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }));
  await waitFor(() => expect(mockCalls).toContain('sign out'));
};
beforeEach(() => {
  mockCalls.length = 0;
  delete mockFiles.photos;
  alert.mockClear();
});

it('files first, then the account, then this phone; nothing more to say when all files are gone', async () => {
  await remove();
  expect(mockCalls).toEqual(['avatar', 'photos', 'chat', 'feedback', 'delete_my_account', 'runs', 'sign out']);
  expect(alert).not.toHaveBeenCalled();
});
it('FA-13: a file that could not be removed is said, and the account still goes', async () => {
  mockFiles.photos = false;
  await remove();
  expect(mockCalls).toContain('delete_my_account');
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Your account is deleted', expect.stringContaining('deleted automatically, usually within a day')));
});
