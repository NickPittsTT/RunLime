import { Image, type ImageSourcePropType, View } from 'react-native';

/**
 * Interim RunLime logo (owner-approved 14 Dec 2026, message 2026-12-14-02; design commit 09a5061).
 * The art has a dark background, so it always sits on its own dark panel, in light and dark mode alike.
 */
const LOGO = require('../../assets/logo-full.png') as ImageSourcePropType;
export const BRAND_PANEL = '#0B1210';

export function BrandLogo({ size = 160 }: { size?: number }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="RunLime"
      testID="brand-logo"
      style={{ alignSelf: 'center', backgroundColor: BRAND_PANEL, borderRadius: 16, padding: 6 }}
    >
      <Image source={LOGO} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
  );
}
