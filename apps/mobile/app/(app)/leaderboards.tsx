import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { Notice, Screen, Segmented, T } from '@/components/ui';
import { ClubBoard } from '@/components/ClubBoard';
import { formatValue, loadBoard, loadChoice, setOptIn, type BoardRow, type Metric, type Period, type Scope } from '@/lib/leaderboards';
import { useTheme } from '@/lib/theme';
import { EmptyArt, Graphic } from '@/components/Graphic';
import type { GraphicSlot } from '@/lib/graphics';

// Slice 6.3 + 6.26: ranks 1–3 show the approved medals (recognition only, no value; owner-accepted IR2-12), with
// the place in real text for screen readers.
const PLACE = ['1st', '2nd', '3rd'];

export default function LeaderboardsScreen() {
  const { c, radius } = useTheme();
  const [kind, setKind] = useState<'people' | 'clubs'>('people');
  const [metric, setMetric] = useState<Metric>('km');
  const [period, setPeriod] = useState<Period>('week');
  const [scope, setScope] = useState<Scope>('everyone');
  const [rows, setRows] = useState<BoardRow[] | null | undefined>(undefined);
  const [optedIn, setOptedIn] = useState<boolean | null>(null);
  const [error, setError] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([loadBoard(metric, period, scope), loadChoice()]).then(([b, ch]) => {
        if (!active) return;
        setRows(b);
        setOptedIn(ch?.opted_in ?? null);
      });
      return () => {
        active = false;
      };
    }, [metric, period, scope]),
  );

  const toggle = async (on: boolean) => {
    setError(undefined);
    setOptedIn(on);
    try {
      await setOptIn(on);
      setRows(await loadBoard(metric, period, scope));
    } catch {
      setOptedIn(!on);
      setError('That didn’t save. Check your connection and try again.');
    }
  };

  return (
    <Screen>
      <Segmented
        label="People or clubs"
        options={[
          { value: 'people', label: 'People' },
          { value: 'clubs', label: 'Clubs' },
        ]}
        value={kind}
        onChange={setKind}
        stretch
      />
      {kind === 'clubs' ? <ClubBoard /> : null}
      {kind === 'people' ? (
        <>
          <Segmented
            label="What to count"
            options={[
              { value: 'km', label: 'Km' },
              { value: 'races', label: 'Races' },
            ]}
            value={metric}
            onChange={setMetric}
            stretch
          />
          <Segmented
            label="Period"
            options={[
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
            value={period}
            onChange={setPeriod}
            stretch
          />
          <Segmented
            label="Who"
            options={[
              { value: 'everyone', label: 'Everyone' },
              { value: 'following', label: 'People I follow' },
            ]}
            value={scope}
            onChange={setScope}
            stretch
          />
          <T variant="caption">
            {metric === 'km'
              ? 'Distance from your tracked runs that pass the speed checks. Typed-in times never count.'
              : 'Races you checked in to by GPS at the start.'}{' '}
            Weeks run Monday to Sunday.
          </T>

          {optedIn !== null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderColor: c.border, borderRadius: radius.md }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>Show me on leaderboards</T>
                <T variant="caption">Others signed in see your nickname (or name) and your total. Never your routes or times.</T>
              </View>
              <Switch accessibilityLabel="Show me on leaderboards" value={optedIn} onValueChange={(v) => void toggle(v)} />
            </View>
          ) : null}
          {error ? <Notice tone="danger">{error}</Notice> : null}

          {rows === undefined ? (
            <T variant="muted">Loading…</T>
          ) : rows === null ? (
            <Notice tone="info">The leaderboard couldn’t load. Check your connection and pull down to try again.</Notice>
          ) : rows.length === 0 ? (
            <EmptyArt slot="empty/empty-leaderboard" testID="board-empty">
              <T variant="muted" style={{ textAlign: 'center' }}>No one on this board yet.</T>
            </EmptyArt>
          ) : (
            <View accessibilityRole="list" style={{ gap: 4 }}>
              {/* Own-rank row only when opted in: the server already leaves out anyone who isn't; this is belt and braces. */}
              {rows.filter((r) => !r.is_me || optedIn !== false).map((r) => (
                <View
                  key={r.user_id}
                  testID={r.is_me ? 'board-me' : undefined}
                  accessible
                  accessibilityLabel={`${r.rank <= 3 ? PLACE[r.rank - 1] : `Rank ${r.rank}`}, ${r.is_me ? 'you' : r.name}, ${formatValue(metric, r.value)}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: radius.md,
                    backgroundColor: r.is_me ? c.surface : 'transparent',
                  }}
                >
                  {r.rank <= 3 ? (
                <Graphic slot={`medals/rank-${r.rank}` as GraphicSlot} size={44} testID={`medal-${r.rank}`} />
              ) : (
                <T style={{ width: 44, fontWeight: '700', textAlign: 'center' }}>{String(r.rank)}</T>
              )}
                  <T style={{ flex: 1, fontWeight: r.is_me ? '700' : '400' }}>{r.is_me ? `${r.name} (you)` : r.name}</T>
                  <T style={{ fontWeight: '700' }}>{formatValue(metric, r.value)}</T>
                </View>
              ))}
            </View>
          )}
        </>
      ) : null}
      <T variant="caption">For fun and recognition only: no prizes or rewards of value.</T>
    </Screen>
  );
}
