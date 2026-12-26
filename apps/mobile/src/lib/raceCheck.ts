import { coachRules, liveRace } from '@runlime/shared/training';
import { coachAlert } from './coachAlerts';
import { applyRaceChange, coachChanged, loadCoach, updateCoach } from './coachStore';
import { forgetRain } from './coachWeather';
import { oldPlans } from './planStore';
import { fetchRace } from './raceDetail';
import { phoneRuns } from './useCoach';

/**
 * The race plan follows the date in the race calendar (B12-2). Checked when RunLime opens or comes back to the front, and when
 * Train for an event shows. The only request is the public race page; nothing about the plan is sent. With no connection, an
 * older copy saved on this phone, a race that can't be read or a save that fails, nothing changes and nobody is told: the next
 * check asks again. True when the plan changed. `active`: still the same account and the same screen.
 */
export async function checkRaceDate(user: string, active: () => boolean = () => true): Promise<boolean> {
  try {
    const raceId = (await loadCoach(user)).event?.raceId;
    if (!raceId || !active()) return false;
    const r = await fetchRace(raceId);
    const race = r.race;
    if (!active() || r.offline || !race) return false;
    let message: string | undefined;
    let changed = false;
    // On what is stored now: the plan may have changed while the answer was on its way.
    const saved = await updateCoach(user, (latest) => {
      if (!active() || latest.event?.raceId !== raceId) return latest;
      const next = applyRaceChange(latest, liveRace(race), undefined, phoneRuns().map((x) => x.started_at));
      message = next.message;
      changed = next.data !== latest;
      return next.data;
    });
    if (!changed) return false;
    if (message) void coachAlert(coachRules.wording.eventNotifyTitle, message);
    if (!saved.event && !saved.setup) void forgetRain(true).catch(() => undefined); // no plan is left to warn about rain for
    coachChanged(user);
    return true;
  } catch {
    return false;
  }
}

/** Told once: a race plan made on the old screen waits on Coach and Train for an event, to be moved or removed. */
export async function tellOldRacePlans(user: string) {
  try {
    if (!(await oldPlans(user)).length) return;
    let tell = false;
    await updateCoach(user, (latest) => {
      if (latest.oldRaceTold) return latest;
      tell = true;
      return { ...latest, oldRaceTold: true };
    });
    if (tell) void coachAlert(coachRules.wording.eventNotifyTitle, coachRules.wording.oldRacePlanNotice);
  } catch {
    // Asked again the next time RunLime opens.
  }
}
