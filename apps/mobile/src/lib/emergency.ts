import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import * as Location from 'expo-location';
import { nominatimReverseUrl, parseNominatimReverse } from '@runlime/shared/location';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { z } from 'zod';
import { beginSharing, currentShare } from './livePosition';
import { loadRaceDay } from './raceDay';
import { getState } from './runDb';
import { readPublicSetting } from './settings';
import { fetchConnections } from './social';
import { supabase } from './supabase';

/**
 * Emergency screen (owner message 2026-12-21-12; free forever, see `protectedFeatures`). RunLime never calls or
 * contacts a service: the person taps a number and their phone's dialler opens with it filled in.
 */

// ---------- the race's medical tent and emergency contact (race day only; the server decides) ----------
const raceSchema = z.object({ event_id: z.string(), name: z.string(), medical_tent: z.string().nullable(), contact_name: z.string().nullable(), contact_phone: z.string().nullable() });
export type RaceEmergency = z.infer<typeof raceSchema>;
const savedSchema = z.object({ at: z.number(), race: raceSchema });
const STORED_AS = 'runlime.raceEmergency.v1';
/** A copy stays on the phone this long, so it works without signal at the race. */
export const RACE_COPY_MS = 14 * 3600_000;

type Native = { setEmergencyRace?: (json: string | null) => Promise<void> };
/** The lock-screen sheet (Android) reads the race details from a small file written here. */
async function tellLockScreen(copy: { at: number; race: RaceEmergency } | null) {
  if (Platform.OS !== 'android') return;
  await requireOptionalNativeModule<Native>('RunLimeHealth')?.setEmergencyRace?.(copy ? JSON.stringify({ ...copy.race, until: copy.at + RACE_COPY_MS }) : null);
}
async function savedRace(now: number): Promise<RaceEmergency | null> {
  const c = savedSchema.safeParse(JSON.parse((await AsyncStorage.getItem(STORED_AS)) ?? 'null'));
  return c.success && now - c.data.at >= 0 && now - c.data.at < RACE_COPY_MS ? c.data.race : null;
}

/** Today's race details: for `eventId`, else the race the run is linked to, else the race this person is going to today. */
export async function loadRaceEmergency(eventId?: string, now = Date.now()): Promise<RaceEmergency | null> {
  try {
    const id = eventId ?? getState<{ link?: { eventId: string } | null }>('active')?.link?.eventId ?? (await loadRaceDay())?.event_id;
    const saved = await savedRace(now);
    if (!id) return saved;
    const { data, error } = await supabase.rpc('event_emergency_today', { p_event: id });
    if (error) return saved && (!eventId || saved.event_id === eventId) ? saved : null;
    const race = raceSchema.safeParse(data);
    if (race.success) {
      const copy = { at: now, race: race.data };
      await AsyncStorage.setItem(STORED_AS, JSON.stringify(copy));
      await tellLockScreen(copy);
      return race.data;
    }
    // The team removed the details (or it is another day): drop this race's copy.
    if (saved?.event_id === id) {
      await AsyncStorage.removeItem(STORED_AS);
      await tellLockScreen(null);
    }
    return null;
  } catch {
    return null;
  }
}

// ---------- where am I ----------
export interface Place { lat: number; lng: number; accuracyM: number | null; at: number }
/** Address or landmark near a point, or null (offline, slow or nothing near). Only the position goes to OpenStreetMap. */
export async function nearbyAddress(p: { lat: number; lng: number }): Promise<string | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(nominatimReverseUrl(p.lat, p.lng), { signal: stop.signal, headers: { Accept: 'application/json', 'User-Agent': 'RunLime-app' } });
    return r.ok ? parseNominatimReverse(await r.json()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const toPlace = (l: Location.LocationObject): Place => ({ lat: l.coords.latitude, lng: l.coords.longitude, accuracyM: l.coords.accuracy ?? null, at: l.timestamp ?? Date.now() });
/** Look the address up again only after moving this far (Nominatim allows few requests). */
const MOVED_DEG = 0.0009; // about 100 m

/** Live position while the screen is open. `address` is undefined while looking, null when there is none. */
export function useWhereAmI() {
  const [place, setPlace] = useState<Place | null>(null);
  const [address, setAddress] = useState<string | null>();
  const [problem, setProblem] = useState<'denied' | 'none' | null>(null);
  useEffect(() => {
    let on = true;
    let sub: { remove: () => void } | undefined;
    let looked: Place | null = null;
    let looking = false;
    const show = (p: Place) => {
      if (!on) return;
      setPlace(p);
      setProblem(null);
      if (looking || (looked && Math.abs(looked.lat - p.lat) < MOVED_DEG && Math.abs(looked.lng - p.lng) < MOVED_DEG)) return;
      looking = true;
      void nearbyAddress(p).then((a) => {
        looking = false;
        if (a) looked = p; // offline: the next position tries again
        if (on) setAddress(a);
      });
    };
    void (async () => {
      try {
        if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') return void (on && setProblem('denied'));
        const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }).catch(() => null);
        if (last) show(toPlace(last));
        const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 5 }, (l) => show(toPlace(l)));
        if (on) sub = s;
        else s.remove();
      } catch {
        if (on) setProblem('none');
      }
    })();
    return () => {
      on = false;
      sub?.remove();
    };
  }, []);
  return { place, address, problem };
}

// ---------- share my location (MR7-01 live sharing) ----------
export type ShareResult = { state: 'on'; id: string; names: string[]; more: number } | { state: 'no_run' | 'no_followers' | 'failed' };
/**
 * One tap: starts live sharing with approved followers when it is not already on. A live link takes at most
 * `live.max_contacts` people, so the people chosen last time come first. Live sharing belongs to a run being recorded.
 */
export async function shareWithFollowers(): Promise<ShareResult> {
  const run = getState<{ id: string; stopRequestedAt?: number }>('active');
  if (!run?.id || run.stopRequestedAt) return { state: 'no_run' };
  const on = currentShare();
  if (on?.run === run.id && Date.now() < on.expires) return { state: 'on', id: on.id, names: [], more: 0 };
  try {
    const { followers } = await fetchConnections();
    if (!followers.length) return { state: 'no_followers' };
    const max = Number(await readPublicSetting('live.max_contacts', 5)) || 5;
    const last = getState<string[]>('share_people') ?? [];
    const order = [...followers].sort((a, b) => Number(last.includes(b.id)) - Number(last.includes(a.id)));
    const chosen = order.slice(0, max);
    const id = await beginSharing(run.id, chosen.map((p) => p.id));
    if (!id) return { state: 'failed' };
    return { state: 'on', id, names: chosen.map((p) => p.display_name), more: followers.length - chosen.length };
  } catch {
    return { state: 'failed' };
  }
}
export const liveLinkMessage = (id: string) => `Emergency: follow my live position in RunLime. Only the followers I chose can open this link. runlime://live?id=${id}`;
