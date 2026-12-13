import { fireEvent, render, screen } from '@testing-library/react-native';
import SettingsScreen from '../app/(app)/settings';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

describe('settings screen (6.14)', () => {
  it('has every setting in sections and opens each screen', async () => {
    render(<SettingsScreen />);
    for (const s of ['Account', 'Notifications', 'Your data', 'Help']) expect(await screen.findByText(s)).toBeTruthy();
    fireEvent.press(screen.getByText('Notification settings'));
    expect(mockPush).toHaveBeenCalledWith('/notification-settings');
    fireEvent.press(screen.getByText('Pilot notice'));
    expect(mockPush).toHaveBeenCalledWith('/pilot-notice-view');
  });
});
