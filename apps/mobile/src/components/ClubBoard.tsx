import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Notice, Segmented, T } from '@/components/ui';
import { formatClubValue, loadClubBoard, type Basis, type ClubMetric, type ClubRow, type Period } from '@/lib/leaderboards';
import { useTheme } from '@/lib/theme';
import { EmptyArt, Graphic } from '@/components/Graphic';
import type { GraphicSlot } from '@/lib/graphics';

const PLACE = ['1st', '2nd', '3rd'];

/** Slice 6.4: club leaderboards. Counts only members whose primary club it is and who opted in. */
export function ClubBoard() {
  const { c, radius } = useTheme();
  const [metric, setMetric] = useState<ClubMetric>('km');
  const [period, setPeriod] = useState<Period>('month');
  const [basis, setBasis] = useState<Basis>('total');
  const [rows, setRows] = useState<ClubRow[] | null | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadClubBoard(metric, period, basis).then((r) => active && setRows(r));
      return () => {
        active = false;
      };
    }, [metric, period, basis]),
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Graphic slot="icons/club" size={32} />
        <T variant="title">Club board</T>
      </View>
      <Segmented
        label="What to count"
        options={[
          { value: 'km', label: 'Km' },
          { value: 'races', label: 'Races' },
          { value: 'turnout', label: 'Members per race' },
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
      {metric !== 'turnout' ? (
        <Segmented
          label="Total or per member"
          options={[
            { value: 'total', label: 'Total' },
            { value: 'per_member', label: 'Per member' },
          ]}
          value={basis}
          onChange={setBasis}
          stretch
        />
      ) : null}
      <T variant="caption">
        Counts members whose primary club it is and who chose to be on leaderboards. Small clubs aren’t listed, so no one’s own numbers can be picked out.
      </T>
      {rows === undefined ? (
        <T variant="muted">Loading…</T>
      ) : rows === null ? (
        <Notice tone="info">The club leaderboard couldn’t load. Check your connection and try again.</Notice>
      ) : rows.length === 0 ? (
        <EmptyArt slot="empty/no-club" testID="club-board-empty">
          <T variant="muted" style={{ textAlign: 'center' }}>No clubs on this board yet.</T>
        </EmptyArt>
      ) : (
        <View accessibilityRole="list" style={{ gap: 4 }}>
          {rows.map((r) => (
            <View
              key={r.club_id}
              accessible
              accessibilityLabel={`${r.rank <= 3 ? PLACE[r.rank - 1] : `Rank ${r.rank}`}, ${r.club_name}${r.is_mine ? ', your club' : ''}, ${formatClubValue(metric, basis, r.value)}, ${r.members} members counted`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: radius.md,
                backgroundColor: r.is_mine ? c.surface : 'transparent',
              }}
            >
              {r.rank <= 3 ? (
                <Graphic slot={`medals/rank-${r.rank}` as GraphicSlot} size={44} testID={`medal-${r.rank}`} />
              ) : (
                <T style={{ width: 44, fontWeight: '700', textAlign: 'center' }}>{String(r.rank)}</T>
              )}
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: r.is_mine ? '700' : '400' }}>{r.is_mine ? `${r.club_name} (your club)` : r.club_name}</T>
                <T variant="caption">{`${r.members} members counted`}</T>
              </View>
              <T style={{ fontWeight: '700' }}>{formatClubValue(metric, basis, r.value)}</T>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
