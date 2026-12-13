import { fireEvent, render, screen } from '@testing-library/react-native';
import BrowseScreen from '../app/(auth)/browse';
import BrowseRaceScreen from '../app/(auth)/browse-race';
import { queryMock, race } from '../test-utils/races';

// Slice 6.13: browse races without an account. Read-only; no RSVP, check-in, community times or photos.
const mockPush = jest.fn();
const mockDismissTo = jest.fn();
const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, dismissTo: mockDismissTo }),
  useLocalSearchParams: () => ({ id: 'a' }),
  Stack: { Screen: () => null },
}));
jest.mock('@/components/RsvpPanel', () => ({ RsvpPanel: () => 'RSVP-PANEL' }));
jest.mock('@/components/CheckInPanel', () => ({ CheckInPanel: () => 'CHECKIN-PANEL' }));
jest.mock('@/components/CommunityBoard', () => ({ CommunityBoard: () => 'COMMUNITY-BOARD' }));
jest.mock('@/components/RaceGallery', () => ({ RaceGallery: () => 'RACE-GALLERY' }));
jest.mock('@/lib/supabase', () => ({
  supabase: { from: (t: string) => mockFrom(t), rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: null } }) } },
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const detail = {
  ...race('a', 4, { name: 'Savannah 5K' }),
  description: null, status_reason: null, route: null, registration_url: 'https://example.org/register', registration_instructions: null,
  package_collection: null, parking: null, contact_email: null, contact_phone: null, charity_name: null, regions: { name: 'Port of Spain' }, event_media: [], event_sponsors: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFrom.mockImplementation((t: string) =>
    t === 'events' ? Object.assign(queryMock({ data: [race('a', 4, { name: 'Savannah 5K' }), race('b', 9, { name: 'Tobago 10K' })], error: null }), { maybeSingle: jest.fn(async () => ({ data: detail, error: null })) }) : queryMock({ data: [], error: null }),
  );
});

describe('browse without an account (6.13)', () => {
  it('lists upcoming races; search narrows; a race opens the guest page', async () => {
    render(<BrowseScreen />);
    expect(await screen.findByText('Savannah 5K')).toBeTruthy();
    expect(screen.getByText('Tobago 10K')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Search races'), 'tobago');
    expect(screen.queryByText('Savannah 5K')).toBeNull();
    fireEvent.press(screen.getByText('Tobago 10K'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/browse-race', params: { id: 'b' } });
    fireEvent.press(screen.getByRole('button', { name: 'Sign up or sign in' }));
    expect(mockDismissTo).toHaveBeenCalledWith('/'); // back to the age check, which always comes first
    expect(mockRpc).not.toHaveBeenCalled(); // nothing about the visitor is sent or stored
  });

  it('guest race page: facts and the organiser link, no RSVP, check-in, community times or photos', async () => {
    render(<BrowseRaceScreen />);
    expect(await screen.findByText('Savannah 5K')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Register with the organiser' })).toBeTruthy();
    expect(screen.getByTestId('guest-prompt')).toBeTruthy();
    for (const hidden of ['RSVP-PANEL', 'CHECKIN-PANEL', 'COMMUNITY-BOARD', 'RACE-GALLERY']) expect(screen.queryByText(hidden)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Sign up or sign in' }));
    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });
});
