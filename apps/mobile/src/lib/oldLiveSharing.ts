import { Platform } from 'react-native';
import { deadline } from './deadline';
import { getKept, getState, setKept, setState } from './runDb';
import { supabase } from './supabase';

type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/**
 * Q26 (owner, 25 Dec 2026): build 12 has no live location for followers. A phone updated from build 11 may still have a link
 * open: this closes it on the server and removes what was kept for it. Nothing here can start sharing or send a position.
 * A link is only ever closed with its own account's sign-in (the server ignores anybody else without an error), and is left
 * alone after its own end, when the server shows nothing any more.
 */
interface Closing { id: string; owner: string; expires: number }
const CLOSING = 'live_closing';
const CLOSE_TIMEOUT_MS = 10_000;
const pending = () => getKept<Closing[]>(CLOSING) ?? [];
const owner = async () => (await supabase.auth.getSession()).data.session?.user.id;

async function closed(x: Closing): Promise<boolean> {
  let done: (() => void) | undefined;
  try {
    if ((await owner()) !== x.owner) return false;
    const answer = await Promise.race([
      supabase.rpc('close_live', { p_id: x.id }),
      new Promise<null>((resolve) => { done = deadline(CLOSE_TIMEOUT_MS, () => resolve(null)); }),
    ]);
    return !!answer && !answer.error && (await owner()) === x.owner;
  } catch {
    return false;
  } finally {
    done?.();
  }
}

let tidied = false;
async function tidy() {
  if (tidied) return;
  tidied = true;
  setKept('share_people', null);
  setKept('live_closed', null);
  try {
    await notifications().cancelScheduledNotificationAsync('runlime-live-no-signal');
    if (Platform.OS === 'android') await notifications().deleteNotificationChannelAsync('live-sharing');
  } catch {
    // Nothing was booked, or no notification support.
  }
}

let chain: Promise<unknown> = Promise.resolve();
/** Every opening of the app, every 15 seconds while something is left, and at sign-out. True when nothing is left open. */
export function closeOldSharing(): Promise<boolean> {
  const run = chain.then(async () => {
    const s = getState<Closing>('share');
    if (s) {
      if (s.id && s.owner) setKept(CLOSING, [...pending().filter((x) => x.id !== s.id), { id: s.id, owner: s.owner, expires: s.expires }]);
      setState('share', null);
    }
    await tidy();
    for (const x of pending()) {
      if (Date.now() >= x.expires || (await closed(x))) setKept(CLOSING, pending().filter((y) => y.id !== x.id));
    }
    return !pending().length;
  });
  chain = run.catch(() => undefined);
  return run;
}
