import { Feature } from './Feature';
import { formatDuration } from '@runlime/shared/runs';
import { colors } from '@runlime/ui-tokens';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import { z } from 'zod';
import { captureRef } from 'react-native-view-shot';
import { Button, Notice, Segmented, T } from '@/components/ui';
import { shareAndDrop } from '@/lib/exportFile';
import { markFinisherShared } from '@/lib/raceDay';
import { eventMediaUrl } from '@/lib/raceDetail';
import { supabase } from '@/lib/supabase';
import { settingText, usePublicSettings } from '@/lib/settings';
import { useTheme } from '@/lib/theme';

export type CardShape = 'square' | 'tall';
/** Pixel size of the shared image: square for chats, tall for full-screen status posts. */
export const CARD_SIZE: Record<CardShape, { width: number; height: number }> = { square: { width: 1080, height: 1080 }, tall: { width: 1080, height: 1920 } };

const sponsorSchema = z.object({ name: z.string(), line: z.string().nullable(), logo_path: z.string().nullable() }).nullable();
type Sponsor = z.infer<typeof sponsorSchema>;

/** Slice 6.23: the race's sponsor slot, only while `share.sponsored_cards_enabled` is on (the server decides). */
async function loadSponsor(eventId: string): Promise<Sponsor> {
  try {
    const { data, error } = await supabase.rpc('finisher_sponsor', { p_event: eventId });
    const parsed = sponsorSchema.safeParse(data ?? null);
    return !error && parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export type FinisherCardProps = { raceName: string; date: string; distanceM: number; movingSeconds: number; eventId?: string | null };

/**
 * Slice 6.5 finisher card: race, date, distance and RunLime branding, shared as an image through the phone's share sheet.
 * Time is off by default; the runner switches it on (D10). Never a route, map or location.
 * Slice 6.18: square or tall image; shared only through the phone's share sheet (owner decision 2026-12-11), where WhatsApp appears.
 * Fixed brand colours so the card looks the same in light and dark mode (lime is a fill/accent on forest only).
 */
export function FinisherCard({ raceName, date, distanceM, movingSeconds, eventId }: FinisherCardProps) {
  const { spacing, radius } = useTheme();
  const settings = usePublicSettings();
  const hashtag = settingText(settings, 'share.hashtag');
  const [showTime, setShowTime] = useState(false);
  const [design,setDesign] = useState<'classic'|'night'|'stripe'>('classic');
  const [shape, setShape] = useState<CardShape>('square');
  const [sponsor, setSponsor] = useState<Sponsor>(null);
  useEffect(() => {
    let active = true;
    if (eventId) void loadSponsor(eventId).then((sp) => active && setSponsor(sp));
    return () => {
      active = false;
    };
  }, [eventId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const card = useRef<View>(null);

  const share = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', ...CARD_SIZE[shape] });
      await shareAndDrop(new File(uri), { mimeType: 'image/png', dialogTitle: 'Share finisher card', UTI: 'public.png' });
      if (eventId) await markFinisherShared(eventId); // 6.12: ticks the race-day card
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
        accessibilityLabel={`Finisher card: ${raceName}, ${date}, ${(distanceM / 1000).toFixed(2)} km${showTime ? `, ${formatDuration(movingSeconds)}` : ''}${sponsor ? `, sponsored by ${sponsor.name}` : ''}`}
        testID={`finisher-card-${shape}`}
        style={{ backgroundColor: design === 'night' ? colors.ink : colors.forest, borderTopWidth:design === 'stripe' ? 16:0,borderColor:colors.lime, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs, aspectRatio: shape === 'square' ? 1 : 9 / 16, justifyContent: 'center', alignSelf: 'center', width: shape === 'square' ? '100%' : '70%' }}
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
        {sponsor ? (
          <View testID="finisher-sponsor" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.sm }}>
            {sponsor.logo_path ? <Image source={{ uri: eventMediaUrl(sponsor.logo_path) }} accessibilityIgnoresInvertColors style={{ width: 40, height: 40 }} resizeMode="contain" /> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontSize: 11 }}>Sponsored by</Text>
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '800' }}>{sponsor.name}</Text>
              {sponsor.line ? <Text style={{ color: colors.ink, fontSize: 13 }}>{sponsor.line}</Text> : null}
            </View>
          </View>
        ) : null}
      </View>
      <Feature id="cards" title="Finisher designs">
        <Segmented label="Card design" value={design} onChange={setDesign} options={[{ value:'classic',label:'Classic' },{ value:'night',label:'Night' },{ value:'stripe',label:'Lime stripe' }]} />
      </Feature>
      <Segmented
        label="Card shape"
        options={[
          { value: 'square', label: 'Square' },
          { value: 'tall', label: 'Tall' },
        ]}
        value={shape}
        onChange={setShape}
        stretch
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T>Show my time on the card</T>
        <Switch accessibilityLabel="Show my time on the card" value={showTime} onValueChange={setShowTime} />
      </View>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <T variant="caption">Square suits chats; tall fills a phone screen. Pick WhatsApp or any app from the share list.</T>
      <Button label="Share finisher card" variant="secondary" busy={busy} onPress={() => void share()} />
    </View>
  );
}
