import { coachRules, dateOf, parseSeasonOverrides, seasonOn } from '@runlime/shared/training';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { Feature } from '@/components/Feature';
import { PainPause } from '@/components/PainPause';
import { SeasonCard } from '@/components/SeasonCard';
import { StartGate } from '@/components/StartGate';
import { Notice, Screen, T } from '@/components/ui';
import { acceptCaveat, caveatAccepted, coachOff, painPaused, todayTT } from '@/lib/coachStore';
import { usePublicSettings } from '@/lib/settings';
import { useCoach } from '@/lib/useCoach';

/** B12-1 (owner, 26 Dec 2026): the current season by itself, from Home and from the Coach group, with or without a plan. */
export default function Season() {
  const settings = usePublicSettings(true);
  const coach = useCoach();
  const { data, update } = coach;
  if (coachOff(settings)) return <Screen testID="season"><Notice tone="info">Coach is switched off at the moment.</Notice></Screen>;
  if (!data || coach.failed) return <Screen testID="season"><StartGate coach={coach} /></Screen>;
  if (!caveatAccepted(data)) return <Screen key="first" testID="season-first"><CoachFirstOpen onAccept={() => update(acceptCaveat(data))} /></Screen>;
  const overrides = settings?.['coach.season_overrides'];
  return (
    <Screen key="card" testID="season">
      <Feature id="coach" title="Coach">
        <T variant="caption" testID="coach-caveat-line">{coachRules.wording.everyScreen}</T>
        {painPaused(data) ? <PainPause data={data} update={update} /> : null}
        {seasonOn(dateOf(todayTT()), parseSeasonOverrides(overrides))
          ? <SeasonCard data={data} update={update} overrides={overrides} resumeWhere="at the top of this screen" />
          : <Notice tone="info">No season is running at the moment.</Notice>}
      </Feature>
    </Screen>
  );
}
