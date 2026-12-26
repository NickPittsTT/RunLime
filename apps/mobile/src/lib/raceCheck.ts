import { coachRules, liveRace } from '@runlime/shared/training';
import { coachAlert } from './coachAlerts';
import { applyRaceChange, coachChanged, loadCoach, updateCoach } from './coachStore';
import { forgetRain } from './coachWeather';
import { oldPlans } from './planStore';
import { fetchRace, type RaceDetail } from './raceDetail';
import { phoneRuns } from './useCoach';

type Check = { again: boolean; active: Set<() => boolean>; done: Promise<boolean> };
const checks = new Map<string, Check>();

/**
 * The race plan follows the date in the race calendar (B12-2). Checked when RunLime opens or comes back to the front, and when
 * Train for an event shows. The only request is the public race page; nothing about the plan is sent. With no connection, an
 * older copy saved on this phone, a race that can't be read or a save that fails, nothing changes and nobody is told: the next
 * check asks again. True when the plan changed. `active`: still the same account and the same screen.
 *
 * IR13-01: one check at a time for an account and its race. A check that is asked for while another waits for its answer joins it:
 * that answer is older than this question, so it is left unused, and the race is asked for once more for everyone.
 */
export async function checkRaceDate(user: string, active: () => boolean = () => true): Promise<boolean> {
  try {
    const raceId = (await loadCoach(user)).event?.raceId;
    if (!raceId || !active()) return false;
    const key = `${user} ${raceId}`;
    const running = checks.get(key);
    if (running) {
      running.active.add(active);
      running.again = true;
      return await running.done;
    }
    const check: Check = { again: false, active: new Set([active]), done: Promise.resolve(false) };
    checks.set(key, check);
    check.done = follow(user, raceId, check).finally(() => checks.delete(key));
    return await check.done;
  } catch {
    return false;
  }
}
async function follow(user: string, raceId: string, check: Check): Promise<boolean> {
  let changed = false;
  do {
    check.again = false;
    const r = await fetchRace(raceId).catch(() => null);
    if (check.again) continue; // a newer question was asked while this answer was on its way
    if (r?.race && !r.offline) changed = (await apply(user, raceId, r.race, () => [...check.active].some((on) => on()))) || changed;
  } while (check.again);
  return changed;
}
async function apply(user: string, raceId: string, race: RaceDetail, active: () => boolean): Promise<boolean> {
  if (!active()) return false;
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
