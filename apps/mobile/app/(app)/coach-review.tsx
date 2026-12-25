import { useLocalSearchParams, useRouter } from 'expo-router';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { coachRules, reviewPrompts, strengthFor, weightTrend, yearReview, type YearReview } from '@runlime/shared/training';
import { colors } from '@runlime/ui-tokens';
import { Feature } from '@/components/Feature';
import { StartGate } from '@/components/StartGate';
import { Button, Notice, Row, Screen, T } from '@/components/ui';
import { shareAndDrop } from '@/lib/exportFile';
import { markReviewed, sixMonthReview } from '@/lib/coachJourney';
import { blocksDone, weightText, type CoachData } from '@/lib/coachStore';
import { useCoach } from '@/lib/useCoach';
import { useTheme } from '@/lib/theme';

/**
 * Look-back reviews (21-11 §7 and §9): "Your 6 months" (private; weight trend only if entered) and "Your year with
 * RunLime" (shareable as a picture through the phone's share sheet; its data type holds no weight or body data).
 */
const w = coachRules.wording;
const hours = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);
const some = (o: { minutes: number; km: number } | undefined) => (o ? `${hours(o.minutes)}${o.km ? `, ${o.km} km` : ''}` : 'None yet');

function Prompts({ id }: { id: 'six-month' | 'yearly' }) {
  const p = reviewPrompts(id);
  return (
    <View testID="review-prompts" style={{ gap: 6 }}>
      <T variant="title">{p.title}</T>
      {p.headings.map((h) => <T key={h.id}>• {h.title}</T>)}
      <T variant="caption">Questions to think about, not a form. Nothing is written down or sent.</T>
    </View>
  );
}

function SixMonths({ data, outings }: { data: CoachData; outings: ReturnType<typeof useCoach>['outings'] }) {
  const router = useRouter();
  const r = sixMonthReview(data, outings);
  const weight = weightTrend(data.weightLog);
  const blocks = data.history.reduce((t, h) => t + h.blocks, 0) + (data.start ? blocksDone(data) : 0);
  const strength = strengthFor(1, Math.max(1, blocks + 1)).level;
  const strengthSessions = outings.filter((o) => o.kind === 'strength').length;
  const months = r.days >= coachRules.journey.reviewDays;
  return (
    <View testID="review-six" style={{ gap: 12 }}>
      <T variant="headline">{months ? 'Your 6 months' : `Your ${r.days + 1} days with Coach`}</T>
      <T variant="muted">{w.reviewPhone}</T>
      <View>
        <Row label="Active minutes a week at the start" value={String(r.minutesBefore)} />
        <Row label="Active minutes a week lately" value={String(r.minutesNow)} />
        <Row label="Longest walk" value={some(r.longestWalk)} />
        <Row label="Longest run" value={some(r.longestRun)} />
        <Row label="Distance" value={`${r.km} km`} />
        <Row label="Sessions" value={String(r.sessions)} />
        <Row label="Active days" value={String(r.activeDays)} />
        <Row label="Strength" value={strengthSessions ? `${strengthSessions} sessions, now level ${strength}` : 'None yet'} />
      </View>
      {weight ? (
        <View testID="review-weight" style={{ gap: 2 }}>
          <T style={{ fontWeight: '700' }}>{w.reviewWeight}</T>
          <T>{weightText(weight.first.kg, data.units.weight)} at first, {weightText(weight.last.kg, data.units.weight)} most recently</T>
        </View>
      ) : null}
      <Prompts id="six-month" />
      <Button testID="review-next" label={w.whatsNext} onPress={() => router.push('/whats-next')} />
    </View>
  );
}

/** The picture that can be shared. Fixed brand colours, totals only. */
function YearCard({ y }: { y: YearReview }) {
  const { radius, spacing } = useTheme();
  const card = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const share = async () => {
    setBusy(true);
    setError(false);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1080 });
      await shareAndDrop(new File(uri), { mimeType: 'image/png', dialogTitle: 'Share your year', UTI: 'public.png' });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  const line = (big: string, small: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Text style={{ color: colors.white, fontSize: 28, fontWeight: '800' }}>{big}</Text>
      <Text style={{ color: colors.white, fontSize: 15 }}>{small}</Text>
    </View>
  );
  return (
    <>
      <View ref={card} collapsable={false} testID="year-card" accessible
        accessibilityLabel={`${w.yearTitle} ${y.year}: ${y.activeDays} active days, ${y.outings} outings, ${y.km} km, ${hours(y.minutes)}`}
        style={{ backgroundColor: colors.forest, borderRadius: radius.lg, padding: spacing.lg, aspectRatio: 1, justifyContent: 'center', gap: 4 }}>
        <Text style={{ color: colors.white, fontSize: 22, fontWeight: '800' }}>run<Text style={{ color: colors.lime }}>lime</Text></Text>
        <Text style={{ color: colors.lime, fontSize: 16, fontWeight: '800', marginBottom: 8 }}>MY YEAR {y.year}</Text>
        {line(String(y.activeDays), y.activeDays === 1 ? 'active day' : 'active days')}
        {line(String(y.outings), y.outings === 1 ? 'outing' : 'outings')}
        {line(String(y.km), 'km')}
        {line(hours(y.minutes), 'moving')}
        {y.busiestMonth ? <Text style={{ color: colors.lime, fontSize: 14, marginTop: 8 }}>Busiest month: {y.busiestMonth}</Text> : null}
      </View>
      {error ? <Notice tone="danger">The picture could not be shared. Please try again.</Notice> : null}
      <Button testID="year-share" label="Share my year" busy={busy} onPress={() => void share()} />
      <T variant="caption">The picture shows these totals only: no weight, places or routes. You choose where it goes.</T>
    </>
  );
}

function Year({ year, outings }: { year: number; outings: ReturnType<typeof useCoach>['outings'] }) {
  const y = yearReview(outings, year);
  return (
    <View testID="review-year" style={{ gap: 12 }}>
      <T variant="headline">{w.yearTitle}</T>
      {y.outings ? (
        <>
          <YearCard y={y} />
          <View>
            <Row label="Walks" value={String(y.walks)} />
            <Row label="Runs" value={String(y.runs)} />
            <Row label="Strength sessions" value={String(y.strength)} />
            <Row label="Longest outing" value={hours(y.longestMinutes)} />
            <Row label="Farthest outing" value={`${y.longestKm} km`} />
          </View>
          <T variant="muted">{w.reviewPhone}</T>
        </>
      ) : <T>No outings from {year} are saved on this phone.</T>}
      <Prompts id="yearly" />
    </View>
  );
}

export default function CoachReview() {
  const kind = String(useLocalSearchParams<{ kind?: string }>().kind ?? 'six-month');
  const coach = useCoach();
  const { data, update, outings } = coach;
  const ready = data && !data.reviewed[kind] && (kind !== 'six-month' || sixMonthReview(data, []).days >= coachRules.journey.reviewDays);
  useEffect(() => {
    if (ready && data) update(markReviewed(data, kind));
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the data has loaded
  const year = /^year-(20\d\d)$/.exec(kind)?.[1];
  return (
    <Screen testID="coach-review">
      <Feature id="coach" title="Coach">
        {!data || coach.failed ? <StartGate coach={coach} /> : year ? <Year year={Number(year)} outings={outings} /> : <SixMonths data={data} outings={outings} />}
      </Feature>
    </Screen>
  );
}
