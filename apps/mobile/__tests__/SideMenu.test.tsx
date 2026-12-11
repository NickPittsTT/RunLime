import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/components/Avatar', () => ({ Avatar: () => null, initials: () => 'AL' }));

// eslint-disable-next-line import/first
import { MENU_TAP_GUARD_MS, SideMenu } from '@/components/SideMenu';

describe('side menu (OBS-01, owner 11 Dec)', () => {
  it('ignores taps for 0.3 s after opening; the header is not tappable; "View profile" opens the profile', () => {
    let t = 1_000_000;
    const now = jest.spyOn(Date, 'now').mockImplementation(() => t);
    const onProfile = jest.fn();
    const onRuns = jest.fn();
    const onClose = jest.fn();
    render(<SideMenu open onClose={onClose} name="Ana Lopez" nickname="Speedy" stat="3 races" onProfile={onProfile} items={[{ key: 'runs', label: 'Run history', icon: 'time-outline', onPress: onRuns }]} />);
    // The tap that opened the menu lands on it: ignored.
    t += 100;
    fireEvent.press(screen.getByRole('link', { name: 'View profile' }));
    fireEvent.press(screen.getByRole('button', { name: 'Run history' }));
    expect(onProfile).not.toHaveBeenCalled();
    expect(onRuns).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Ana Lopez/ })).toBeNull();
    // After the guard: taps work.
    t += MENU_TAP_GUARD_MS;
    fireEvent.press(screen.getByRole('link', { name: 'View profile' }));
    expect(onProfile).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', { name: 'Run history' }));
    expect(onRuns).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
    now.mockRestore();
  });
});
