/** MR7-12: a live-position web link opens the live screen; only the server decides who sees a position. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import LiveLink from '../app/live/[id]';

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const mockRouter = { replace: jest.fn(), push: jest.fn() };
let mockId: string | undefined;
let mockStatus: string;
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: mockId }) }));
jest.mock('@/state/session', () => ({ useSession: () => ({ status: mockStatus }) }));
beforeEach(() => {
  jest.clearAllMocks();
  mockId = ID;
  mockStatus = 'ready';
});

it('signed in: opens the live screen, with the calendar behind it', () => {
  render(<LiveLink />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/live', params: { id: ID } });
}, 40_000);
it('signed out: asks to sign in and opens nothing', () => {
  mockStatus = 'signedOut';
  render(<LiveLink />);
  expect(screen.getByText(/Sign in, then tap the link again/)).toBeTruthy();
  expect(mockRouter.push).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});
it('a broken link says so; an unfinished account finishes set-up first', () => {
  mockId = 'x';
  render(<LiveLink />);
  expect(screen.getByText(/This link is not complete/)).toBeTruthy();
  expect(mockRouter.push).not.toHaveBeenCalled();
  mockStatus = 'needsProfile';
  render(<LiveLink />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/complete-profile');
});
