import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { coachLibrary, coachRules, dateOf, parseSeasonOverrides, seasonContent, seasonOn } from '@runlime/shared/training';
import { Button, Notice, T } from '@/components/ui';
import { PausedHere } from '@/components/PainPause';
import { joinSeason, leaveSeason, painPaused, seasonKey, todayTT, type CoachData } from '@/lib/coachStore';
import { openModule } from '@/lib/openModule';
import { useTheme } from '@/lib/theme';

const w = coachRules.wording;
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

/** The current season on Coach (21-11 §8): join, then its focus, hydration line and two example weeks. Opt-in, personal. */
export function SeasonCard({ data, update, overrides, resumeWhere = 'further down this screen' }: { data: CoachData; update: (d: CoachData) => void; overrides: unknown; resumeWhere?: string }) {
  const router = useRouter();
  const { c, radius } = useTheme();
  const today = todayTT();
  const season = seasonOn(dateOf(today), parseSeasonOverrides(overrides));
  if (!season) return null;
  const content = seasonContent(season.id);
  const joined = !!data.seasons[seasonKey(season)];
  const days = String(season.daysLeft + 1);
  const lib = coachLibrary().moduleById;
  return (
    <View testID="coach-season" style={{ gap: 8, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: 14 }}>
      <T variant="title">{content.name}</T>
      <T>{content.intro}</T>
      {joined ? (
        <>
          <Notice tone="success">{fill(w.seasonJoined, { name: content.name, days })}</Notice>
          <T>{content.focus}</T>
          {content.hydration ? <T testID="coach-season-hydration" variant="caption">{content.hydration}</T> : null}
          {content.exampleWeeks.map((wk, i) => (
            <View key={wk.title} style={{ gap: 4 }}>
              <T style={{ fontWeight: '800' }}>Example week {i + 1}: {wk.title}</T>
              {wk.sessions.map((s, j) => {
                const m = lib.get(s.module);
                if (!m) return null;
                return (
                  <View key={j} style={{ gap: 4 }}>
                    <T>{m.name}{s.note ? ` · ${s.note}` : ''}</T>
                    <Button variant="secondary" testID={`coach-season-start-${i}-${j}`} label={`Start ${m.name.toLowerCase()}`} disabled={painPaused(data)} onPress={() => openModule(router, m, s.level, today)} />
                    {painPaused(data) ? <PausedHere where={resumeWhere} /> : null}
                  </View>
                );
              })}
            </View>
          ))}
          <Button variant="secondary" testID="coach-season-leave" label={w.seasonLeave} onPress={() => update(leaveSeason(data, season))} />
        </>
      ) : (
        <>
          <T variant="muted">{days} days to go.</T>
          <Button testID="coach-season-join" label={fill(w.seasonJoin, { name: content.name })} onPress={() => update(joinSeason(data, season))} />
        </>
      )}
      <T variant="caption">{w.seasonPersonal}</T>
    </View>
  );
}
