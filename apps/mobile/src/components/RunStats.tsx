import { avgSpeedKmh, caloriesInfo, estimateCalories, formatDuration, formatPace, missingTimeText, shownPace } from '@runlime/shared/runs';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Notice, T } from '@/components/ui';
import { useTheme } from '@/lib/theme';

export type RunStatsInput = {
  distance_m: number;
  moving_seconds: number;
  elapsed_seconds: number;
  avg_pace_sec_per_km: number | null;
  calories_est: number | null;
  calories_basis: 'weight' | 'general' | null;
  splits: number[];
  /** T-5: seconds without a position; absent or null = not known (older app versions). */
  missing_seconds?: number | null;
};

/**
 * Run stats grid (owner 2026-12-12-03 §2d), laid out like established exercise apps: Distance, Moving time, Total
 * time, Avg pace, Avg speed, Calories (ⓘ explains the estimate), then splits. Runs saved by older app versions
 * without calories get an estimate here (standard body weight, labelled). Elevation is left out: phone GPS height is
 * too rough to add up climbs reliably, and the app doesn't record it yet.
 */
export function RunStats({ run, testID = 'run-stats' }: { run: RunStatsInput; testID?: string }) {
  const { c, fontSize } = useTheme();
  const [info, setInfo] = useState(false);
  const cal =
    run.calories_est !== null
      ? { kcal: run.calories_est, basis: run.calories_basis ?? 'general' }
      : estimateCalories(run.distance_m, run.moving_seconds, null);
  // Walks under 100 m saved before the 0.05 km rule have no pace stored: work it out here from 50 m.
  const pace = shownPace(run.distance_m, run.moving_seconds, run.avg_pace_sec_per_km);
  const missing = missingTimeText(run.missing_seconds, true);
  const speed = avgSpeedKmh(run.distance_m, run.moving_seconds);
  const tiles: { label: string; value: string; info?: boolean }[] = [
    { label: 'Distance', value: `${(run.distance_m / 1000).toFixed(2)} km` },
    { label: 'Moving time', value: formatDuration(run.moving_seconds) },
    { label: 'Total time', value: formatDuration(run.elapsed_seconds) },
    { label: 'Avg pace', value: `${formatPace(pace)} /km` },
    { label: 'Avg speed', value: speed === null ? '–' : `${speed.toFixed(1)} km/h` },
    { label: 'Calories', value: String(cal.kcal), info: true },
  ];
  return (
    <View testID={testID} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        {tiles.map((t) => (
          <View key={t.label} style={{ width: '50%', padding: 4 }}>
            <View style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: 12, padding: 12, minHeight: 72 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T variant="caption">{t.label}</T>
                {t.info ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="About the calorie estimate"
                    accessibilityState={{ expanded: info }}
                    hitSlop={14}
                    onPress={() => setInfo((v) => !v)}
                  >
                    <T variant="caption" style={{ fontWeight: '700' }}>ⓘ</T>
                  </Pressable>
                ) : null}
              </View>
              <T style={{ fontSize: fontSize.title, fontWeight: '800', color: c.ink }}>{t.value}</T>
            </View>
          </View>
        ))}
      </View>
      {missing ? <Notice tone="info" testID="missing-time">{missing}</Notice> : null}
      {info ? <T variant="muted" testID="calories-info">{caloriesInfo(cal.basis)}</T> : null}
      {run.splits.length ? (
        <View testID="run-splits" style={{ gap: 2 }}>
          <T variant="title">Splits</T>
          {run.splits.map((s, i) => (
            <T key={i}>{`Km ${i + 1}: ${formatPace(s)} /km`}</T>
          ))}
        </View>
      ) : null}
    </View>
  );
}
