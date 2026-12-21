/** 21-12: a shared race link opens the app on that race (Android App Links and the website's "Open app" button). */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SharedRaceLink from '../app/e/[slug]';

const mockRouter = { replace: jest.fn(), push: jest.fn() };
let mockSlug: string | undefined = 'savannah-5k';
let mockStatus = 'ready';
let mockAnswer: { data: unknown; error: unknown };
const mockEq = jest.fn();
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => mockRouter, useLocalSearchParams: () => ({ slug: mockSlug }) }));
jest.mock('@/state/session', () => ({ useSession: () => ({ status: mockStatus }) }));
jest.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ select: () => ({ eq: (...a: unknown[]) => (mockEq(...a), { in: () => ({ maybeSingle: async () => mockAnswer }) }) }) }) } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSlug = 'savannah-5k';
  mockStatus = 'ready';
  mockAnswer = { data: { id: 'e1' }, error: null };
});

it('signed in: opens the race, with the calendar behind it', async () => {
  render(<SharedRaceLink />);
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/race/[id]', params: { id: 'e1' } }), { timeout: 30_000 });
  expect(mockEq).toHaveBeenCalledWith('slug', 'savannah-5k');
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
}, 40_000);

it('no account: opens the visitors\' race page', async () => {
  mockStatus = 'signedOut';
  render(<SharedRaceLink />);
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/browse-race', params: { id: 'e1' } }));
});

it('a race that is gone or a broken link says so; offline can try again', async () => {
  mockAnswer = { data: null, error: null };
  const { unmount } = render(<SharedRaceLink />);
  expect(await screen.findByText('This race is no longer listed.')).toBeTruthy();
  unmount();
  mockEq.mockClear();
  mockSlug = '../admin';
  const second = render(<SharedRaceLink />);
  expect(await screen.findByText('This race is no longer listed.')).toBeTruthy();
  expect(mockEq).not.toHaveBeenCalled();
  second.unmount();
  mockSlug = 'savannah-5k';
  mockAnswer = { data: null, error: { message: 'offline' } };
  render(<SharedRaceLink />);
  await screen.findByText(/Check your connection/);
  mockAnswer = { data: { id: 'e1' }, error: null };
  fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledTimes(1));
});
