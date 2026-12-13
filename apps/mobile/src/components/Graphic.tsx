import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { useGraphic, type GraphicSlot } from '@/lib/graphics';

/**
 * One approved in-app graphic (slice 6.26) in the phone's light or dark version. Decorative by default: the words
 * next to it (badge name, rank, stat label) carry the meaning for screen readers, never the art.
 */
export function Graphic({ slot, size, width, height, style, testID }: { slot: GraphicSlot; size?: number; width?: number; height?: number; style?: StyleProp<ImageStyle>; testID?: string }) {
  const source = useGraphic(slot);
  return (
    <Image
      testID={testID ?? `graphic-${slot}`}
      source={source}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      accessibilityIgnoresInvertColors
      resizeMode="contain"
      style={[{ width: width ?? size, height: height ?? size }, style]}
    />
  );
}

/** An empty state: the approved picture with real text under it. */
export function EmptyArt({ slot, children, testID }: { slot: GraphicSlot; children: React.ReactNode; testID?: string }) {
  return (
    <>
      <Graphic slot={slot} width={160} height={120} style={{ alignSelf: 'center' }} testID={testID} />
      {children}
    </>
  );
}
