import { Image, type ImageSourcePropType, Text, View } from 'react-native';
import { useTheme } from '@/lib/theme';

/**
 * Borderless logo made only from the approved profile-header art (design commit 9b4b2f8): outline and rounded corners
 * cropped off, the faint rectangle behind the shoe softened into the banner colour; nothing redrawn or recoloured.
 * 318×98 with @2x/@3x. How it was made: assets/graphics/profile-banner/README.md.
 */
const LOGO = require('../../assets/graphics/profile-banner/profile-banner-logo.png') as ImageSourcePropType;

/** Owner message 2026-12-21-13 §1: the banner and Profile title bar colours, the same in light and dark mode. */
export const PROFILE_BANNER = {
  background: '#0B1210',
  title: '#FFFFFF',
  back: '#A3E635',
  tagline: '#94A3B8', // 7.4:1 on #0B1210 (WCAG AA needs 4.5:1)
  height: 150,
  logoAspect: 954 / 294,
  logoMaxWidth: 440, // on wider screens only the dark band widens
};

/** Profile title bar: dark, white "Profile", lime back arrow, light status-bar icons while the Profile screen is in front. */
export const profileTitleBar = {
  title: 'Profile',
  headerStyle: { backgroundColor: PROFILE_BANNER.background },
  headerTintColor: PROFILE_BANNER.back,
  headerTitleStyle: { color: PROFILE_BANNER.title, fontWeight: '700' as const },
  headerShadowVisible: false,
};

/**
 * Profile banner (owner message 2026-12-21-13 §1, replacing the inset plaque from 2026-12-19-01): a full-width,
 * edge-to-edge dark band about 150 dp tall directly under the title bar; the borderless logo centred and contained
 * (never stretched); the tagline as native text in soft grey inside the band. Same in light and dark mode.
 * `bleed` is the parent's horizontal and top padding, cancelled so the band reaches the screen edges.
 */
export function ProfileHeader({ bleed }: { bleed?: number }) {
  const { fontSize } = useTheme();
  const b = bleed ?? 0;
  return (
    <View
      testID="profile-header"
      accessible
      accessibilityRole="image"
      accessibilityLabel="RunLime, Run, Discover, Belong"
      style={{
        marginHorizontal: -b,
        marginTop: -b,
        minHeight: PROFILE_BANNER.height,
        backgroundColor: PROFILE_BANNER.background,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 4,
      }}
    >
      <Image
        source={LOGO}
        testID="profile-header-logo"
        resizeMode="contain"
        style={{ width: '100%', maxWidth: PROFILE_BANNER.logoMaxWidth, aspectRatio: PROFILE_BANNER.logoAspect }}
      />
      <Text
        testID="header-tagline"
        maxFontSizeMultiplier={1.6}
        style={{ color: PROFILE_BANNER.tagline, fontSize: fontSize.body, fontWeight: '600', textAlign: 'center' }}
      >
        Run • Discover • Belong
      </Text>
    </View>
  );
}
