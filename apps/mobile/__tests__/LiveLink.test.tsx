/** Q26 (owner, 25 Dec 2026): followers can no longer see a live position; an old link says so and asks the server nothing. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import LiveLink from '../app/live/[id]';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => ({ replace: mockReplace }), useLocalSearchParams: () => ({ id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' }) }));
jest.mock('@/state/session', () => ({ useSession: () => ({ status: 'ready' }) }));

it('an old live link says that live positions are gone and names the emergency link', () => {
  render(<LiveLink />);
  expect(screen.getByText(/no longer shares a live position with followers.*emergency link/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Go to RunLime' }));
  expect(mockReplace).toHaveBeenCalledWith('/');
});
