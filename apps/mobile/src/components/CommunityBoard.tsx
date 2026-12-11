import { formatDuration, formatPace, parseRaceTime } from '@runlime/shared/runs';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button, Chip, Notice, Segmented, T, TextField } from '@/components/ui';
import { loadBoard, shareTime, withdrawTime, type BoardRow, type ShareOptions } from '@/lib/communityTimes';
import { friendlyError } from '@/lib/errors';
import { settingText, usePublicSettings } from '@/lib/settings';
import { blockUser } from '@/lib/social';
import { useTheme } from '@/lib/theme';

const OWN_STATUS: Record<string, string> = {
  review: 'Waiting for a speed check: only you can see it until a RunLime admin approves it.',
  excluded: 'Not shown: it did not pass the speed check.',
  rejected: 'Not shown: faster than the speed limit for community times.',
};
const km = (d: number) => `${Number.isInteger(d) ? d : d.toFixed(1)} km`;

/**
 * Race page (Phase 6.2): community times. Self-recorded, opt-in, check-in required; Tracked or Typed in; flagged
 * times hidden until approved; withdraw any time; report a time or block a person. The disclaimer is always shown.
 */
export function CommunityBoard({ eventId, startsAt }: { eventId: string; startsAt: string }) {
  const [started] = useState(() => Date.parse(startsAt) <= Date.now());
  const { c, radius } = useTheme();
  const router = useRouter();
  const settings = usePublicSettings();
  const disclaimer = settingText(settings, 'community.disclaimer');
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [opts, setOpts] = useState<ShareOptions | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [source, setSource] = useState<'tracked' | 'typed'>('typed');
  const [runId, setRunId] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();

  const apply = useCallback((r: Awaited<ReturnType<typeof loadBoard>>) => {
    if (!r) return;
    setRows(r.rows);
    setOpts(r.options);
    setDistance((d) => d ?? r.options?.distances[0]?.km ?? r.rows[0]?.distance_km ?? null);
    if (r.options?.runs.length) {
      setSource('tracked');
      setRunId((id) => id ?? r.options!.runs[r.options!.runs.length - 1]!.id);
    }
  }, []);
  const load = useCallback(async () => apply(await loadBoard(eventId)), [apply, eventId]);
  useEffect(() => {
    if (!started) return;
    let active = true;
    void loadBoard(eventId).then((r) => active && apply(r));
    return () => {
      active = false;
    };
  }, [apply, eventId, started]);

  if (!started || rows === null) return null;
  const distances = opts?.distances ?? [];
  const shown = rows.filter((r) => distance === null || r.distance_km === distance);
  const mine = rows.find((r) => r.is_mine && r.distance_km === distance);
  const others = shown.filter((r) => r.status === null || r.is_mine);
  const ranks: (number | null)[] = [];
  let n = 0;
  for (const r of others) {
    const counted = r.status === null || r.status === 'counted' || r.status === 'approved';
    if (counted) n += 1;
    ranks.push(counted ? n : null);
  }

  const onShare = async () => {
    if (distance === null) return;
    setMessage(undefined);
    const seconds = parseRaceTime(typed);
    if (source === 'typed' && seconds === null) return setMessage({ tone: 'danger', text: 'Enter your time as minutes:seconds (25:30) or hours:minutes:seconds (1:05:30).' });
    if (source === 'tracked' && !runId) return setMessage({ tone: 'danger', text: 'Choose the run to share.' });
    setBusy(true);
    const error = await shareTime(eventId, distance, source === 'tracked' ? { source, runId: runId! } : { source, seconds: seconds! });
    setBusy(false);
    if (error) return setMessage({ tone: 'danger', text: friendlyError(error) });
    setMessage({ tone: 'success', text: 'Shared. You can withdraw it at any time.' });
    setTyped('');
    await load();
  };

  const onWithdraw = (id: string) =>
    Alert.alert('Withdraw your time?', 'It is removed from this board straight away.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Withdraw',
        style: 'destructive',
        onPress: () =>
          void withdrawTime(id).then((error) => {
            setMessage(error ? { tone: 'danger', text: friendlyError(error) } : { tone: 'success', text: 'Withdrawn.' });
            void load();
          }),
      },
    ]);

  const onMore = (r: BoardRow) =>
    Alert.alert(r.name, undefined, [
      { text: 'Report this time', onPress: () => router.push({ pathname: '/report', params: { kind: 'profile', userId: r.user_id, ref: `community_time:${r.id}`, name: `${r.name}'s community time` } }) },
      {
        text: `Block ${r.name}`,
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Block ${r.name}?`, "You won't see each other's times, profiles or races.", [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Block', style: 'destructive', onPress: () => void blockUser(r.user_id).then(() => load()) },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  return (
    <View testID="community-board" style={{ gap: 10, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}>
      <T variant="title">Community times</T>
      <Notice>{disclaimer ?? 'Community times are self-recorded by participants and are not verified. For official times, contact the organiser.'}</Notice>
      <T variant="caption">No prizes. Only runners who checked in at the race can share a time.</T>
      {distances.length > 1 ? (
        <Segmented label="Distance" options={distances.map((d) => ({ value: String(d.km), label: d.label }))} value={String(distance)} onChange={(v) => setDistance(Number(v))} />
      ) : null}
      {others.length === 0 ? <T variant="muted">No times shared yet.</T> : null}
      {others.map((r, i) => {
        const rank = ranks[i];
        return (
          <View key={r.id} testID="community-time" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <T style={{ width: 28, fontWeight: '800' }}>{rank !== null ? `${rank}.` : '–'}</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: r.is_mine ? '800' : '400' }}>{r.is_mine ? `${r.name} (you)` : r.name}</T>
              <T variant="caption">{`${formatDuration(r.time_seconds)} · ${formatPace(r.pace_sec_per_km)} /km · ${r.source === 'tracked' ? 'Tracked' : 'Typed in'}`}</T>
            </View>
            {r.is_mine ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${r.name}'s time`} onPress={() => onMore(r)} hitSlop={12} style={{ padding: 8 }}>
                <T style={{ fontWeight: '800' }}>···</T>
              </Pressable>
            )}
          </View>
        );
      })}
      {mine ? (
        <View style={{ gap: 6 }}>
          {mine.status && OWN_STATUS[mine.status] ? <Notice>{OWN_STATUS[mine.status]}</Notice> : null}
          <Button label="Withdraw my time" variant="secondary" onPress={() => onWithdraw(mine.id)} />
        </View>
      ) : null}
      {opts?.checked_in && opts.open && distance !== null ? (
        <View testID="community-share" style={{ gap: 8 }}>
          <T style={{ fontWeight: '800' }}>{mine ? `Replace your ${km(distance)} time` : `Share your ${km(distance)} time`}</T>
          {opts.runs.length ? (
            <Segmented label="How" options={[{ value: 'tracked', label: 'Tracked run' }, { value: 'typed', label: 'Type it in' }]} value={source} onChange={setSource} />
          ) : null}
          {source === 'tracked' && opts.runs.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {opts.runs.map((r) => (
                <Chip key={r.id} label={`${(r.distance_m / 1000).toFixed(2)} km · ${formatDuration(r.moving_seconds)}`} selected={runId === r.id} onPress={() => setRunId(r.id)} />
              ))}
            </View>
          ) : (
            <TextField label="Your time" hint="minutes:seconds, or hours:minutes:seconds" value={typed} onChangeText={setTyped} placeholder="25:30" keyboardType="numbers-and-punctuation" maxLength={8} />
          )}
          <Button label="Share my time" onPress={() => void onShare()} busy={busy} />
        </View>
      ) : opts && !opts.checked_in && opts.open ? (
        <T variant="caption">Check in at the race to share your time here.</T>
      ) : null}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </View>
  );
}
