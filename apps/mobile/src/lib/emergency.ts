import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import * as Location from 'expo-location';
import { distanceM, SAME_STREET_M, type FoundAddress, type WherePlace } from '@runlime/shared/location';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { z } from 'zod';
import { nearbyAddress } from './nearbyAddress';
import { checkRaceDay } from './raceDay';
import { getState, runOwner } from './runDb';
import { supabase } from './supabase';

/**
 * Emergency screen (owner message 2026-12-21-12; free forever, see `protectedFeatures`). RunLime never calls or
 * contacts a service: the person taps a number and their phone's dialler opens with it filled in.
 */

// ---------- the race's medical tent and emergency contact (race day only; the server decides) ----------
const raceSchema = z.object({ event_id: z.string(), name: z.string(), medical_tent: z.string().nullable(), contact_name: z.string().nullable(), contact_phone: z.string().nullable() });
export type RaceEmergency = z.infer<typeof raceSchema>;
/** `until`: when the race's own window ends (its calendar day, or 12 hours after the start); the server says so. */
const answerSchema = raceSchema.extend({ until: z.iso.datetime({ offset: true }).optional() });
/** `mine`: the race this person is going to or running. Only that one is offered without asking which race it is. */
const savedSchema = z.record(z.string(), z.object({ at: z.number(), until: z.number(), mine: z.boolean(), race: raceSchema }));
type Saved = z.infer<typeof savedSchema>;
const STORED_AS = 'runlime.raceEmergency.v2';
const STORED_BEFORE = 'runlime.raceEmergency.v1';
/** FA-14: a copy stays on the phone (for a race without signal) at most this long, and never past the race's window. */
export const RACE_COPY_MS = 12 * 3600_000;

type Native = { setEmergencyRace?: (json: string | null) => Promise<void> };
/** The lock-screen sheet (Android) reads the race details from a small file written here. */
async function tellLockScreen(copy: Saved[string] | null) {
  if (Platform.OS !== 'android') return;
  await requireOptionalNativeModule<Native>('RunLimeHealth')?.setEmergencyRace?.(copy ? JSON.stringify({ ...copy.race, until: copy.until }) : null);
}
/** The copies still allowed; the ones past their time are deleted here, not only ignored. */
async function savedRaces(now: number): Promise<Saved> {
  await AsyncStorage.removeItem(STORED_BEFORE);
  const all = savedSchema.safeParse(JSON.parse((await AsyncStorage.getItem(STORED_AS)) ?? '{}'));
  const list = all.success ? all.data : {};
  const keep = Object.fromEntries(Object.entries(list).filter(([, c]) => now >= c.at && now < c.until));
  if (!all.success || Object.keys(keep).length !== Object.keys(list).length) await writeRaces(keep);
  return keep;
}
async function writeRaces(all: Saved) {
  if (Object.keys(all).length) await AsyncStorage.setItem(STORED_AS, JSON.stringify(all));
  else await AsyncStorage.removeItem(STORED_AS);
  await tellLockScreen(Object.values(all).find((c) => c.mine) ?? null);
}
/** Every opening of the app: delete copies past their time. */
export const tidyRaceEmergency = (now = Date.now()) => savedRaces(now).then(() => undefined, () => undefined);
/** Sign-out and account switch: no race contact stays on the phone. */
export async function forgetRaceEmergency() {
  await AsyncStorage.multiRemove([STORED_AS, STORED_BEFORE]);
  await tellLockScreen(null);
}

/** `savedAt`: this is the copy from the phone, from that time; the screen says so. */
export type ShownRace = RaceEmergency & { savedAt?: number };
const fromCopy = (c: Saved[string] | undefined): ShownRace | null => (c ? { ...c.race, savedAt: c.at } : null);

/** The race of the recording that is on, never of one that waits to be saved for another account (IR13-03). */
function linkedRace(): string | undefined {
  const a = getState<{ owner?: string | null; link?: { eventId: string } | null }>('active');
  return a && (!a.owner || a.owner === runOwner()) ? a.link?.eventId : undefined;
}

/**
 * Today's race details: for `eventId`, else the race the run is linked to, else the race this person is going to today.
 * Without a connection only the copy of that same race is used (FA-14); never another race's contact.
 */
export async function loadRaceEmergency(eventId?: string, now = Date.now()): Promise<ShownRace | null> {
  try {
    const saved = await savedRaces(now);
    let id = eventId ?? linkedRace();
    if (!id) {
      const today = await checkRaceDay();
      if (today === 'unknown') return fromCopy(Object.values(saved).find((c) => c.mine));
      if (!today) return null;
      id = today.event_id;
    }
    const { data, error } = await supabase.rpc('event_emergency_today', { p_event: id });
    if (error) return fromCopy(saved[id]);
    const { [id]: before, ...others } = saved;
    const answer = answerSchema.safeParse(data);
    if (!answer.success || answer.data.event_id !== id) {
      // The team removed the details, the race was cancelled, or it is another day: drop this race's copy.
      if (before) await writeRaces(others);
      return null;
    }
    const { until, ...race } = answer.data;
    const mine = !eventId || !!before?.mine;
    if (mine) for (const c of Object.values(others)) c.mine = false;
    await writeRaces({ ...others, [id]: { at: now, until: Math.min(now + RACE_COPY_MS, until ? Date.parse(until) : Infinity), mine, race } });
    return race;
  } catch {
    return null;
  }
}

// ---------- where am I ----------
const toPlace = (l: Location.LocationObject): WherePlace => ({ lat: l.coords.latitude, lng: l.coords.longitude, accuracyM: l.coords.accuracy ?? null, at: l.timestamp ?? Date.now() });
/** A failed look-up waits this long before it asks again (Nominatim allows few requests). */
const RETRY_MS = 15_000;

/**
 * Live position while the screen is open. `found` is the newest address together with the spot it belongs to (FA-04):
 * `describeWhere` never puts it on another position. `now` moves on, so an old position shows its age.
 */
export function useWhereAmI() {
  const [place, setPlace] = useState<WherePlace | null>(null);
  const [found, setFound] = useState<FoundAddress | null>(null);
  const [looking, setLooking] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'none' | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let on = true;
    let sub: { remove: () => void } | undefined;
    let newest: WherePlace | null = null;
    let looked: WherePlace | null = null;
    let busy = false;
    let nextLook = 0;
    const far = (a: WherePlace | null, b: WherePlace) => !a || distanceM(a.lat, a.lng, b.lat, b.lng) > SAME_STREET_M;
    const look = () => {
      const p = newest;
      if (!on || !p || busy || Date.now() < nextLook || !far(looked, p)) return;
      busy = true;
      setLooking(true);
      void nearbyAddress(p).then((text) => {
        busy = false;
        if (text) looked = p;
        else nextLook = Date.now() + RETRY_MS;
        if (!on) return;
        setLooking(false);
        if (text) setFound({ text, lat: p.lat, lng: p.lng, at: p.at });
        look(); // the person moved on while this was looked up
      });
    };
    const show = (p: WherePlace) => {
      if (!on || (newest && p.at < newest.at)) return; // a late, older fix never replaces a newer one
      newest = p;
      setPlace(p);
      setNow(Date.now());
      setProblem(null);
      look();
    };
    const timer = setInterval(() => {
      setNow(Date.now());
      look();
    }, 5000);
    void (async () => {
      try {
        if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') return void (on && setProblem('denied'));
        const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }).catch(() => null);
        if (last) show(toPlace(last));
        // Never let Google's "turn on Location Accuracy" box cover the emergency numbers; GPS works without it.
        // distanceInterval 0: someone lying still must keep getting fresh positions, or theirs would turn "old".
        const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 0, mayShowUserSettingsDialog: false }, (l) => show(toPlace(l)));
        if (on) sub = s;
        else s.remove();
      } catch {
        if (on) setProblem('none');
      }
    })();
    return () => {
      on = false;
      clearInterval(timer);
      sub?.remove();
    };
  }, []);
  return { place, found, looking, problem, now };
}
