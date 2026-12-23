import { distanceM, emergencyLink, SAME_STREET_M, type FoundAddress, type WherePlace } from '@runlime/shared/location';
import { z } from 'zod';
import { config } from './config';
import { deadline } from './deadline';
import { ASK_AFTER_MS, bookLinkNotices, dropLinkNotices, ENDING_BEFORE_MS } from './linkNotices';
import { nearbyAddress } from './nearbyAddress';
import { getKept, runOwner, setKept } from './runDb';
import { supabase } from './supabase';

/**
 * Build 11, item 9: the emergency link (docs/phase-7/EMERGENCY-LINK.md). Works with and without a run, for 6 hours or
 * until stopped. The phone keeps the link; the server only its hash. RunLime never sends the link itself.
 */
interface Link {
  owner: string;
  id: string;
  token: string;
  started: number;
  expires: number;
  /** When a position was last tried, and when one last arrived. */
  tried: number;
  arrived: number;
  /** The newest street with the spot it belongs to, and when the next look-up may be made. */
  street?: FoundAddress | null;
  nextLook?: number;
  /** "Yes, still needed" was pressed. It never moves the end (L-4). */
  answered?: boolean;
  /** The end came while nobody had stopped it; only the last street is still readable. */
  over?: boolean;
}
interface Closing { id: string; owner: string; until: number }
const LINK = 'elink';
const CLOSING = 'elink_closing';
const CLOSED = 'elink_closed';
export const SEND_EVERY_MS = 15_000;
const LOOK_EVERY_MS = 60_000;
export const LAST_STREET_MS = 24 * 3600_000;
export const QUIET_MS = 2 * 60_000;
const CLOSE_TIMEOUT_MS = 10_000;

/** Storage that can't be opened must never take a screen, a run or a sign-out down with it. */
function kept(): Link | null {
  try {
    return getKept<Link>(LINK);
  } catch {
    return null;
  }
}
const isOn = (l: Link | null, now = Date.now()) => !!l && !l.over && now < l.expires;
/** The link that is on, whoever is signed in: sending and the location service follow this. */
export const linkOn = (now = Date.now()): { expires: number } | null => {
  const l = kept();
  return l && isOn(l, now) ? l : null;
};
const signedIn = async () => (await supabase.auth.getSession()).data.session?.user.id;
export const linkUrl = (l: { token: string }) => emergencyLink(config.webUrl, l.token);

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
export function onLinkChange(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
/** The tracker owns the phone's one location service; it turns it on or off for the link. Rejects if it can't start. */
let followLocation: () => Promise<void> = async () => undefined;
export const linkNeedsLocation = (f: () => Promise<void>) => {
  followLocation = f;
};

let starting: Promise<string> | null = null;
let generation = 0;
/** Starts the link and gives its address. A second tap gets the one that is on. */
export function startLink(place: WherePlace | null, found: FoundAddress | null): Promise<string> {
  starting ??= begin(place, found).finally(() => {
    starting = null;
  });
  return starting;
}
async function begin(place: WherePlace | null, found: FoundAddress | null): Promise<string> {
  const now = kept();
  if (now && isOn(now) && now.owner === (await signedIn())) return linkUrl(now);
  const token = ++generation;
  const { data, error } = await supabase.rpc('open_emergency_link');
  if (error) throw error;
  const made = z.object({ id: z.uuid(), token: z.string().regex(/^[0-9a-f]{64}$/), seconds: z.number().positive() }).parse(data);
  const owner = await signedIn();
  const at = Date.now();
  const l: Link = { owner: owner ?? '', id: made.id, token: made.token, started: at, expires: at + made.seconds * 1000, tried: 0, arrived: at, street: found };
  if (!owner || token !== generation) {
    if (owner) await close({ id: l.id, owner, until: l.expires });
    throw new Error('Signed out');
  }
  setKept(LINK, l);
  setKept(CLOSED, null);
  try {
    await followLocation();
  } catch (e) {
    await stopLink();
    throw e;
  }
  if (token !== generation) {
    // Stopped while the location service was starting: it goes off again.
    await followLocation().catch(() => undefined);
    throw new Error('Stopped');
  }
  void bookLinkNotices(l.started, l.expires).then(() => (kept() ? undefined : dropLinkNotices())); // stopped meanwhile
  changed();
  if (place) void sendLinkFix({ timestamp: place.at, coords: { latitude: place.lat, longitude: place.lng, accuracy: place.accuracyM } });
  return linkUrl(l);
}

/**
 * Stop sharing, or "Remove it now" after the end. Sending stops at once, connection or not; the request to close the link
 * is kept and tried again until the server confirms it. True = confirmed.
 */
export async function stopLink(): Promise<boolean> {
  generation++;
  const l = kept();
  if (!l) return true;
  setKept(LINK, null);
  void dropLinkNotices();
  void followLocation().catch(() => undefined);
  return close({ id: l.id, owner: l.owner, until: l.expires + LAST_STREET_MS });
}

let trying = 0;
let chain: Promise<unknown> = Promise.resolve();
const pending = () => getKept<Closing[]>(CLOSING) ?? [];
async function close(item: Closing) {
  setKept(CLOSING, [...pending().filter((x) => x.id !== item.id), item]);
  await retryLinkClosing();
  return !pending().some((x) => x.id === item.id);
}
async function ask(item: Closing) {
  let done: (() => void) | undefined;
  try {
    if ((await signedIn()) !== item.owner) return false; // the server ignores anybody else without an error
    const answer = await Promise.race([
      supabase.rpc('close_emergency_link', { p_id: item.id }),
      new Promise<null>((resolve) => {
        done = deadline(CLOSE_TIMEOUT_MS, () => resolve(null));
      }),
    ]);
    return !!answer && !answer.error && (await signedIn()) === item.owner;
  } catch {
    return false;
  } finally {
    done?.();
  }
}
/** Tries every link not yet confirmed closed; one attempt at a time. */
export function retryLinkClosing(): Promise<void> {
  const run = chain.then(async () => {
    if (!pending().length) return;
    trying++;
    changed();
    try {
      for (const item of pending()) {
        if (!((await ask(item)) || Date.now() >= item.until)) continue;
        setKept(CLOSING, pending().filter((x) => x.id !== item.id));
        setKept(CLOSED, { owner: item.owner });
      }
    } finally {
      trying--;
      changed();
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

/** The end: at 6 hours sending and the location service stop; a day later the phone forgets the link too. */
export function tidyLink(now = Date.now()) {
  const l = kept();
  if (!l || now < l.expires) return;
  if (now >= l.expires + LAST_STREET_MS) setKept(LINK, null);
  else if (!l.over) setKept(LINK, { ...l, over: true });
  else return;
  void dropLinkNotices();
  void followLocation().catch(() => undefined);
  changed();
}

let sending = false;
/** Every position the phone gets while the link is on comes through here, from a run or from the link's own service. */
export async function sendLinkFix(fix: { timestamp: number; coords: { latitude: number; longitude: number; accuracy?: number | null } }): Promise<void> {
  const l = kept();
  if (!l) return;
  if (!isOn(l)) return tidyLink();
  if (sending || (l.tried <= Date.now() && Date.now() - l.tried < SEND_EVERY_MS)) return;
  sending = true;
  /** Only this link, only while it is still on: a Stop in between always wins. */
  const update = (part: Partial<Link>) => {
    const newest = kept();
    if (newest?.id === l.id) setKept(LINK, { ...newest, ...part });
    return newest?.id === l.id;
  };
  try {
    const { latitude: lat, longitude: lng } = fix.coords;
    update({ tried: Date.now() });
    const far = (a: { lat: number; lng: number } | null | undefined) => !a || distanceM(a.lat, a.lng, lat, lng) > SAME_STREET_M;
    let street = l.street;
    if (far(street) && Date.now() >= (l.nextLook ?? 0)) {
      const text = await nearbyAddress({ lat, lng });
      if (text) street = { text, lat, lng, at: fix.timestamp };
      if (!update({ nextLook: Date.now() + LOOK_EVERY_MS, street })) return;
    }
    const who = await signedIn();
    // Nobody for a moment (a sign-in that could not be renewed without a connection) is a gap; somebody else is not.
    if (!who) return;
    if (who !== l.owner) return void (await stopLink());
    if (kept()?.id !== l.id) return;
    const { data, error } = await supabase.rpc('emergency_link_fix', {
      p_id: l.id, p_lat: lat, p_lng: lng, p_accuracy: fix.coords.accuracy ?? null, p_age: Math.max(0, (Date.now() - fix.timestamp) / 1000), p_street: far(street) ? null : street!.text,
    });
    if (error) return; // a gap: the next position tries again
    if (data === true) update({ arrived: Date.now() });
    else if (kept()?.id === l.id) {
      // Not on any more at the server: a new link was started on another phone, or the end came.
      setKept(LINK, null);
      setKept(CLOSED, { owner: l.owner });
      void dropLinkNotices();
      void followLocation().catch(() => undefined);
    }
    changed();
  } catch {
    // no connection: the next position tries again
  } finally {
    sending = false;
  }
}

/** "Yes, still needed": the question goes, the end stays where it is. */
export function keepLink() {
  const l = kept();
  if (l) setKept(LINK, { ...l, answered: true });
  changed();
}

export type LinkNotice = {
  /** Still open at the server although this phone stopped it. */
  closing: 'trying' | 'waiting' | null;
  closed: boolean;
  link: { state: 'on'; url: string; expires: number; ask: boolean; ending: boolean; quietSince: number | null } | { state: 'ended'; expires: number; until: number; street: string | null } | null;
};
/** What the signed-in person must see about their emergency link; null = nothing. */
export function linkNotice(now = Date.now()): LinkNotice | null {
  try {
    const owner = runOwner();
    if (!owner) return null;
    const l = kept();
    const mine = l?.owner === owner ? l : null;
    const waiting = pending().some((x) => x.owner === owner);
    const closed = !waiting && getKept<{ owner: string }>(CLOSED)?.owner === owner;
    const link: LinkNotice['link'] = !mine || now >= mine.expires + LAST_STREET_MS
      ? null
      : isOn(mine, now)
        ? {
            state: 'on', url: linkUrl(mine), expires: mine.expires, ask: !mine.answered && now >= mine.started + ASK_AFTER_MS, ending: now >= mine.expires - ENDING_BEFORE_MS,
            quietSince: now - mine.arrived > QUIET_MS ? mine.arrived : null,
          }
        : { state: 'ended', expires: mine.expires, until: mine.expires + LAST_STREET_MS, street: mine.street?.text ?? null };
    if (!link && !waiting && !closed) return null;
    return { closing: waiting ? (trying ? 'trying' : 'waiting') : null, closed, link };
  } catch {
    return null;
  }
}
export function dismissLinkClosed() {
  setKept(CLOSED, null);
  changed();
}
