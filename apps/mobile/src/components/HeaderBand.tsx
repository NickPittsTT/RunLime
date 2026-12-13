import { useWindowDimensions, View } from 'react-native';
import { Graphic } from '@/components/Graphic';
import { T } from '@/components/ui';

/**
 * Header band (slice 6.26, MR-25): the approved landscape art, full width at its 320:100 shape so the shoe stays
 * inside the band, with the tagline as native text under it, never over the art or the sun. Interim art until the
 * redrawn shoe is passed (MR-23); swapping it is a file swap.
 */
export function HeaderBand({ horizontalPadding = 16 }: { horizontalPadding?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width - horizontalPadding * 2, 640);
  return (
    <View testID="header-band" style={{ gap: 6 }}>
      <Graphic slot="header/landscape" width={w} height={Math.round((w * 100) / 320)} style={{ borderRadius: 12 }} />
      <T variant="caption" style={{ fontWeight: '700', textAlign: 'center' }} testID="header-tagline">
        Run • Discover • Belong
      </T>
    </View>
  );
}
