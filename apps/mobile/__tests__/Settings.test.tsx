import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SettingsScreen from '../app/(app)/settings';

const mockPush = jest.fn();
let mockSurveyOpen = false;
let mockPremium = false;
const mockUsageRead = jest.fn(async () => true);
const mockSetUsage = jest.fn(async (_on: boolean) => undefined);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/lib/feedback', () => ({ useOpenSurvey: () => mockSurveyOpen }));
jest.mock('@/lib/premium', () => ({ usePremiumEnabled: () => mockPremium, MANAGE_SUBSCRIPTION_URL: 'https://example.org' }));
jest.mock('@/lib/usage', () => ({ usageCountsOn: () => mockUsageRead(), setUsageCountsOn: (v: boolean) => mockSetUsage(v) }));

describe('settings screen (6.14)', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockSurveyOpen = false;
    mockPremium = false;
    mockUsageRead.mockClear();
  });

  const row = (name: string) => screen.queryByRole('button', { name });
  it('Account, Your data and Help fold; what must never fold is on the screen at once', async () => {
    mockSurveyOpen = true;
    mockPremium = true;
    render(<SettingsScreen />);
    for (const name of ['Notification settings', 'Emergency contacts', 'Manage or cancel subscription', 'Pilot survey', 'Report a safety concern', 'Delete account']) expect(row(name)).toBeTruthy();
    for (const name of ['Account', 'Your data', 'Help']) expect(row(name)!.props.accessibilityState).toEqual({ expanded: false });
    for (const name of ['Edit profile & privacy', 'Download your data', 'Send feedback', 'Contact support', 'Help & legal']) expect(row(name)).toBeNull();
    fireEvent.press(row('Pilot survey')!);
    expect(mockPush).toHaveBeenCalledWith('/survey');
    await waitFor(() => expect(mockUsageRead).toHaveBeenCalled());
  });
  it.each([
    ['Notification settings', null, '/notification-settings'],
    ['Emergency contacts', null, '/emergency-contact'],
    ['Report a safety concern', null, { pathname: '/report', params: { kind: 'general' } }],
    ['Delete account', null, '/delete-account'],
    ['Edit profile & privacy', 'Account', '/edit-profile'],
    ['Your areas and distances', 'Account', { pathname: '/onboarding', params: { edit: '1' } }],
    ['Download your data', 'Your data', '/your-data'],
    ['Send feedback', 'Help', '/feedback'],
    ['Contact support', 'Help', '/support'],
    ['Pilot notice', 'Help', '/pilot-notice-view'],
    ['Help & legal', 'Help', '/legal'],
  ])('%s (in %s) opens its screen', async (name, group, to) => {
    render(<SettingsScreen />);
    if (group) fireEvent.press(row(group)!);
    fireEvent.press(row(name)!);
    expect(mockPush).toHaveBeenCalledWith(to);
    expect(row('Pilot survey')).toBeNull(); // only while a survey is open
    expect(row('Manage or cancel subscription')).toBeNull(); // only with Premium
    await waitFor(() => expect(mockUsageRead).toHaveBeenCalled());
  });
  it('6.29: usage counts can be turned off, and stay off when the group closes and opens', async () => {
    render(<SettingsScreen />);
    fireEvent.press(row('Your data')!);
    await waitFor(() => expect(screen.getByLabelText('Share usage counts').props.value).toBe(true));
    fireEvent(screen.getByLabelText('Share usage counts'), 'valueChange', false);
    expect(mockSetUsage).toHaveBeenCalledWith(false);
    expect(screen.getByText(/no name, account, phone id or location/)).toBeTruthy();
    fireEvent.press(row('Your data')!);
    expect(screen.queryByLabelText('Share usage counts')).toBeNull();
    fireEvent.press(row('Your data')!);
    expect(screen.getByLabelText('Share usage counts').props.value).toBe(false);
  });
});
