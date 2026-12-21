import { render, screen } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { StyleSheet } from 'react-native';
import { PROFILE_BANNER, ProfileHeader, profileTitleBar } from '@/components/ProfileHeader';
import { LightStatusBar } from '@/lib/lightStatusBar';

const mockSetStyle = jest.fn();
jest.mock('expo-status-bar', () => ({ setStatusBarStyle: (s: string) => mockSetStyle(s), StatusBar: ({ style }: { style: string }) => (mockSetStyle(`mounted:${style}`), null) }));
jest.mock('expo-router', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (f: () => void | (() => void)) => require('react').useEffect(f, [f]),
}));
let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }));

/** WCAG relative luminance contrast. */
function contrast(a: string, b: string) {
  const l = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

function bannerStyle() {
  return StyleSheet.flatten(screen.getByTestId('profile-header').props.style);
}

describe('profile banner (owner message 2026-12-21-13 §1)', () => {
  beforeEach(() => mockSetStyle.mockClear());

  it('is a full-width dark band about 150 dp tall that cancels the screen padding (edge to edge)', () => {
    render(<ProfileHeader bleed={16} />);
    const s = bannerStyle();
    expect(s.backgroundColor).toBe('#0B1210');
    expect(s.marginHorizontal).toBe(-16);
    expect(s.marginTop).toBe(-16);
    expect(s.minHeight).toBe(150);
  });

  it('shows the borderless logo contained and centred, never stretched, with a capped width so only the band widens', () => {
    render(<ProfileHeader />);
    const logo = screen.getByTestId('profile-header-logo');
    expect(logo.props.resizeMode).toBe('contain');
    const s = StyleSheet.flatten(logo.props.style);
    expect(s.aspectRatio).toBeCloseTo(954 / 294);
    expect(s.maxWidth).toBe(PROFILE_BANNER.logoMaxWidth);
    expect(bannerStyle().alignItems).toBe('center');
  });

  it('puts the tagline inside the banner as native soft-grey text that passes WCAG AA', () => {
    render(<ProfileHeader />);
    const tagline = screen.getByText('Run • Discover • Belong');
    expect(StyleSheet.flatten(tagline.props.style).color).toBe('#94A3B8');
    expect(contrast('#94A3B8', '#0B1210')).toBeGreaterThanOrEqual(4.5);
    expect(screen.getByTestId('profile-header')).toContainElement(tagline);
  });

  it('is one accessible element labelled "RunLime, Run, Discover, Belong"', () => {
    render(<ProfileHeader />);
    expect(screen.getByLabelText('RunLime, Run, Discover, Belong')).toBe(screen.getByTestId('profile-header'));
  });

  it('looks the same in light and dark mode', () => {
    mockScheme = 'light';
    const r = render(<ProfileHeader bleed={16} />);
    const light = bannerStyle();
    const lightTag = StyleSheet.flatten(screen.getByText('Run • Discover • Belong').props.style).color;
    mockScheme = 'dark';
    r.rerender(<ProfileHeader bleed={16} />);
    expect(bannerStyle()).toEqual(light);
    expect(StyleSheet.flatten(screen.getByText('Run • Discover • Belong').props.style).color).toBe(lightTag);
    mockScheme = 'light';
  });

  it('the Profile title bar is dark with a white title and a lime back arrow, joined to the banner', () => {
    expect(profileTitleBar).toMatchObject({
      title: 'Profile',
      headerStyle: { backgroundColor: '#0B1210' },
      headerTintColor: '#A3E635',
      headerTitleStyle: { color: '#FFFFFF' },
      headerShadowVisible: false,
    });
    const layout = readFileSync(join(__dirname, '../app/(app)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/name="profile" options=\{profileTitleBar\}/);
  });

  it('21-16 §1: mounts a light status bar while the Profile screen is in front (on top of the app\'s automatic one), none after', () => {
    const r = render(<LightStatusBar />);
    expect(mockSetStyle).toHaveBeenLastCalledWith('mounted:light');
    expect(r.toJSON()).toBeNull(); // the bar draws nothing itself
    const profile = readFileSync(join(__dirname, '../app/(app)/profile.tsx'), 'utf8');
    expect(profile).toMatch(/<LightStatusBar \/>/);
  });
});
