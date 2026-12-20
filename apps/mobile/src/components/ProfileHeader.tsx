import { Image, type ImageSourcePropType, View } from 'react-native';
import { T } from '@/components/ui';
import { useTheme } from '@/lib/theme';

/** The approved logo lockup, 320×100 with @2x/@3x (design commit 9b4b2f8, MR-007 pass). */
const LOCKUP = require('../../assets/graphics/profile-header/profile-header.png') as ImageSourcePropType;

/**
 * Profile header (owner message 2026-12-19-01, replacing the landscape banner removed by 2026-12-14-04): the logo
 * lockup on its own dark plaque, the same in light and dark mode (never tinted or inverted), 3.2:1, contain, at most
 * 640 dp wide; the tagline is separate native text under it.
 */
export function ProfileHeader() {
  const { spacing } = useTheme();
  return (
    <View testID="profile-header" style={{ gap: spacing.xs, paddingVertical: spacing.xs }}>
      <Image
        source={LOCKUP}
        accessible
        accessibilityRole="image"
        accessibilityLabel="RunLime"
        testID="profile-header-logo"
        resizeMode="contain"
        style={{ width: '100%', maxWidth: 640, aspectRatio: 3.2, alignSelf: 'center', borderRadius: 12 }}
      />
      <T variant="caption" style={{ fontWeight: '700', textAlign: 'center' }} testID="header-tagline">
        Run • Discover • Belong
      </T>
    </View>
  );
}
