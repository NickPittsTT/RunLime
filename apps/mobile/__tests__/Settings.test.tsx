import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SettingsScreen from '../app/(app)/settings';

const mockPush = jest.fn();
let mockSurveyOpen = false;
const mockSetUsage = jest.fn(async (_on: boolean) => undefined);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/lib/feedback', () => ({ useOpenSurvey: () => mockSurveyOpen }));
jest.mock('@/lib/usage', () => ({ usageCountsOn: async () => true, setUsageCountsOn: (v: boolean) => mockSetUsage(v) }));

describe('settings screen (6.14)', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockSurveyOpen = false;
  });

  it('has every setting in sections and opens each screen', async () => {
    render(<SettingsScreen />);
    for (const s of ['Account', 'Notifications', 'Your data', 'Help']) expect(await screen.findByText(s)).toBeTruthy();
    fireEvent.press(screen.getByText('Notification settings'));
    expect(mockPush).toHaveBeenCalledWith('/notification-settings');
    fireEvent.press(screen.getByText('Pilot notice'));
    expect(mockPush).toHaveBeenCalledWith('/pilot-notice-view');
    fireEvent.press(screen.getByText('Send feedback'));
    expect(mockPush).toHaveBeenCalledWith('/feedback');
    expect(screen.queryByText('Pilot survey')).toBeNull(); // only while a survey is open
  });

  it('6.29: offers the pilot survey while one is open, and usage counts can be turned off', async () => {
    mockSurveyOpen = true;
    render(<SettingsScreen />);
    fireEvent.press(await screen.findByText('Pilot survey'));
    expect(mockPush).toHaveBeenCalledWith('/survey');
    const toggle = screen.getByLabelText('Share usage counts');
    await waitFor(() => expect(toggle.props.value).toBe(true));
    fireEvent(toggle, 'valueChange', false);
    expect(mockSetUsage).toHaveBeenCalledWith(false);
    expect(screen.getByText(/no name, account, phone id or location/)).toBeTruthy();
  });
});
