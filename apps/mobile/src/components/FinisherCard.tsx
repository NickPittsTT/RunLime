import { formatDuration } from '@runlime/shared/runs';
import { colors } from '@runlime/ui-tokens';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Button, Notice, T } from '@/components/ui';
import { settingText, usePublicSettings } from '@/lib/settings';
import { useTheme } from '@/lib/theme';

export type FinisherCardProps = { raceName: string; date: string; distanceM: number; movingSeconds: number };

/**
 * Slice 6.5 finisher card: race, date, distance and RunLime branding, shared as an image through the phone's share sheet.
 * Time is off by default; the runner switches it on (D10). Never a route, map or location.
 * Fixed brand colours so the card looks the same in light and dark mode (lime is a fill/accent on forest only).
 */
export function FinisherCard({ raceName, date, distanceM, movingSeconds }: FinisherCardProps) {
  const { spacing, radius } = useTheme();
  const settings = usePublicSettings();
  const hashtag = settingText(settings, 'share.hashtag');
  const [showTime, setShowTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const card = useRef<View>(null);

  const share = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share finisher card', UTI: 'public.png' });
    } catch {
      setError('The card could not be shared. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.sm }} testID="finisher-card">
      <T variant="title">Finisher card</T>
      <View
        ref={card}
        collapsable={false}
        accessible
        accessibilityLabel={`Finisher card: ${raceName}, ${date}, ${(distanceM / 1000).toFixed(2)} km${showTime ? `, ${formatDuration(movingSeconds)}` : ''}`}
        style={{ backgroundColor: colors.forest, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs }}
      >
        <Text style={{ color: colors.white, fontSize: 22, fontWeight: '800' }}>
          run<Text style={{ color: colors.lime }}>lime</Text>
        </Text>
        <Text style={{ color: colors.lime, fontSize: 14, fontWeight: '700', marginTop: spacing.sm }}>FINISHER</Text>
        <Text style={{ color: colors.white, fontSize: 24, fontWeight: '800' }}>{raceName}</Text>
        <Text style={{ color: colors.white, fontSize: 16 }}>{date}</Text>
        <Text style={{ color: colors.white, fontSize: 32, fontWeight: '800', marginTop: spacing.sm }}>{`${(distanceM / 1000).toFixed(2)} km`}</Text>
        {showTime ? <Text style={{ color: colors.white, fontSize: 18, fontWeight: '700' }}>{`Time ${formatDuration(movingSeconds)} (Tracked)`}</Text> : null}
        {hashtag ? <Text style={{ color: colors.lime, fontSize: 14, marginTop: spacing.sm }}>{hashtag}</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T>Show my time on the card</T>
        <Switch accessibilityLabel="Show my time on the card" value={showTime} onValueChange={setShowTime} />
      </View>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button label="Share finisher card" variant="secondary" busy={busy} onPress={() => void share()} />
    </View>
  );
}
