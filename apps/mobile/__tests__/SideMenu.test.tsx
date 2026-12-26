import { fireEvent, render, screen } from '@testing-library/react-native';
import { Modal } from 'react-native';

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

  it('B12-1: on a slow phone the guard counts from when the menu is really shown', () => {
    let t = 1_000_000;
    const now = jest.spyOn(Date, 'now').mockImplementation(() => t);
    const onEvent = jest.fn();
    render(<SideMenu open startGroup="coach" onClose={() => undefined} name="Ana" nickname={null} stat="" onProfile={() => undefined} items={[]}
      groups={[{ key: 'coach', title: 'Coach', icon: 'fitness-outline', items: [{ key: 'event', label: 'Train for an event', icon: 'flag-outline', onPress: onEvent }] }]} />);
    t += 2_000; // the phone needed two seconds to draw it
    fireEvent(screen.UNSAFE_getByType(Modal), 'show');
    t += 100;
    fireEvent.press(screen.getByRole('button', { name: 'Train for an event' })); // the second tap of a double tap
    expect(onEvent).not.toHaveBeenCalled();
    t += MENU_TAP_GUARD_MS;
    fireEvent.press(screen.getByRole('button', { name: 'Train for an event' }));
    expect(onEvent).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });

  it('6.14: groups open one at a time and respect the tap guard', () => {
    let t = 1_000_000;
    const now = jest.spyOn(Date, 'now').mockImplementation(() => t);
    const onClubs = jest.fn();
    render(
      <SideMenu
        open
        onClose={() => undefined}
        name="Ana"
        nickname={null}
        stat=""
        onProfile={() => undefined}
        items={[]}
        groups={[
          { key: 'social', title: 'Social', icon: 'people-outline', items: [{ key: 'clubs', label: 'Clubs', icon: 'shield-outline', onPress: onClubs }] },
          { key: 'run', title: 'Run', icon: 'walk-outline', items: [{ key: 'pacing', label: 'Pacing calculator', icon: 'calculator-outline', onPress: () => undefined }] },
        ]}
      />,
    );
    t += 100;
    fireEvent.press(screen.getByRole('button', { name: 'Social' }));
    expect(screen.queryByRole('button', { name: 'Clubs' })).toBeNull(); // guard
    t += MENU_TAP_GUARD_MS;
    fireEvent.press(screen.getByRole('button', { name: 'Social' }));
    fireEvent.press(screen.getByRole('button', { name: 'Clubs' }));
    expect(onClubs).toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Run' }));
    expect(screen.queryByRole('button', { name: 'Clubs' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pacing calculator' })).toBeTruthy();
    now.mockRestore();
  });
});

describe('chat badge (6.27)', () => {
  it('Q15: the unread count shows on the closed Social heading, then on Chat when it is open', () => {
    let t = 1_000_000;
    const now = jest.spyOn(Date, 'now').mockImplementation(() => t);
    render(
      <SideMenu
        open
        onClose={() => undefined}
        name="Ana"
        nickname={null}
        stat=""
        onProfile={() => undefined}
        items={[]}
        groups={[{ key: 'social', title: 'Social', icon: 'people-outline', badge: 4, items: [{ key: 'chat', label: 'Chat', icon: 'chatbubbles-outline', badge: 4, onPress: () => undefined }] }]}
      />,
    );
    t += MENU_TAP_GUARD_MS + 100;
    expect(screen.getByTestId('menu-badge-social')).toHaveTextContent('4');
    fireEvent.press(screen.getByRole('button', { name: 'Social, 4 unread' }));
    expect(screen.queryByTestId('menu-badge-social')).toBeNull();
    expect(screen.getByTestId('menu-badge-chat')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chat, 4 unread' })).toBeTruthy();
    now.mockRestore();
  });
});
