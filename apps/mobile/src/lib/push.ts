import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Phone notifications (Expo Push → Firebase Cloud Messaging on Android). The in-app inbox works without this.
 * Android 13+: the system permission prompt is shown only after our explainer (never at app start).
 *
 * The phone's token is (re)registered whenever someone is signed in and permission is granted: at app start, after
 * sign-in or an account switch, and when the token changes. Sign-out removes it (owner retest 2026-10-18: tokens
 * were only registered from the explainer, so after a sign-out/in no phone notifications arrived).
 */
const askedKey = (uid: string) => `runlime.pushAsked.v1.${uid}`;

/**
 * Sound + banner by default (owner retest B8: alerts arrived silently until "Pop on screen" and "Sound" were switched
 * on by hand). Android keeps a channel's settings once created, so each change needs a new id; old ones are removed.
 */
export const PUSH_CHANNEL_ID = 'race-alerts';
const OLD_CHANNEL_IDS = ['default', 'race-updates'];

export type PushStatus = 'on' | 'off' | 'denied' | 'unavailable';

/** Show notifications that arrive while the app is open (background/killed ones are shown by Android itself). */
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Must exist before any notification arrives: Android drops notifications for a channel the app never created. */
export async function ensurePushChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name: 'Race updates',
      description: 'Race changes, reminders, organiser updates, followers and clubs',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 250, 150, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: true,
    });
    for (const id of OLD_CHANNEL_IDS) await Notifications.deleteNotificationChannelAsync(id).catch(() => undefined);
  } catch {
    // Older Android or no notification support: nothing to set up.
  }
}

export async function pushStatus(): Promise<PushStatus> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return 'on';
    return p.canAskAgain === false ? 'denied' : 'off';
  } catch {
    return 'unavailable';
  }
}

/** Whether to show the explainer after a natural moment (first RSVP, follow or club request). Once per account. */
export async function shouldOfferPush(uid: string): Promise<boolean> {
  try {
    if ((await pushStatus()) !== 'off') return false;
    return (await AsyncStorage.getItem(askedKey(uid))) === null;
  } catch {
    return false;
  }
}

export async function markPushOffered(uid: string): Promise<void> {
  await AsyncStorage.setItem(askedKey(uid), new Date().toISOString()).catch(() => undefined);
}

const projectId = () => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

/** `device`: the phone's own token when we already have it. Without it, Expo asks the phone, which calls the token listener. */
async function thisPhoneToken(device?: Notifications.DevicePushToken): Promise<string> {
  const id = projectId();
  const options = { ...(id ? { projectId: id } : {}), ...(device ? { devicePushToken: device } : {}) };
  return (await Notifications.getExpoPushTokenAsync(options)).data;
}

// The token this phone last registered, so sign-out can remove it without asking Expo again (owner retest B1:
// a failed unregister left a signed-out phone receiving the account's notifications). A failed removal is kept as
// pending and retried (signed in or not) until the server confirms.
const TOKEN_KEY = 'runlime.pushToken.v1';
const PENDING_KEY = 'runlime.pushUnregisterPending.v1';
const store = {
  get: (k: string) => AsyncStorage.getItem(k).catch(() => null),
  set: (k: string, v: string) => AsyncStorage.setItem(k, v).catch(() => undefined),
  del: (k: string) => AsyncStorage.removeItem(k).catch(() => undefined),
};

/**
 * IR13-06: adding and removing this phone never overlap. Each waits for the one asked before it, so the order on the server is the
 * order here. A removal without an answer may still land on the server a little later, also after the phone was added again: when that
 * can no longer happen, the phone is added once more.
 */
let chain: Promise<unknown> = Promise.resolve();
function next<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(job);
  chain = run.catch(() => undefined);
  return run;
}
/** The last removal of a token that got no answer, and when it was sent. */
const UNSURE_KEY = 'runlime.pushUnregisterUnsure.v1';
/** The phone gives up on a request after 30 s, and the server ends its own work sooner. */
const SETTLED_MS = 120_000;
async function unsureFor(token: string): Promise<number> {
  const [t, at] = ((await store.get(UNSURE_KEY)) ?? '').split(' ');
  const left = SETTLED_MS - Math.abs(Date.now() - Number(at));
  if (t === token && left > 0) return left;
  if (t) await store.del(UNSURE_KEY);
  return 0;
}
let later: ReturnType<typeof setTimeout> | undefined;
const addLater = (ms: number) => {
  clearTimeout(later);
  later = setTimeout(() => void syncPushRegistration(), ms);
};

const register = (token: string) => next(async (): Promise<boolean> => {
  // A removal still pending for this phone must reach the server before the phone is attached to anyone.
  if (!(await removePending())) {
    addLater(SETTLED_MS);
    return false;
  }
  await store.set(TOKEN_KEY, token); // first: a sign-out knows what to remove, also when this gets no answer
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  if (error) return false;
  const unsure = await unsureFor(token);
  if (unsure) addLater(unsure);
  return true;
});

async function unregister(token: string): Promise<boolean> {
  const before = await store.get(UNSURE_KEY);
  await store.set(UNSURE_KEY, `${token} ${Date.now()}`);
  try {
    const { error, status } = await supabase.rpc('unregister_push_token', { p_token: token });
    // Any answer of the server ends this one. An earlier one without an answer may still land.
    if (!error || status) await (before ? store.set(UNSURE_KEY, before) : store.del(UNSURE_KEY));
    return !error;
  } catch {
    return false;
  }
}
/** True when no removal is waiting any more. */
async function removePending(): Promise<boolean> {
  const pending = await store.get(PENDING_KEY);
  if (!pending) return true;
  if (!(await unregister(pending))) return false;
  await store.del(PENDING_KEY);
  return true;
}

/** Retry a removal that failed earlier (offline at sign-out, app closed mid-way). Safe to call any time. */
export const retryPendingUnregister = (): Promise<void> => next(async () => void (await removePending()));

/**
 * If notifications are allowed, make sure this phone is registered to the signed-in account (idempotent). Never asks
 * for permission. Returns 'on' only when the token is stored.
 */
export async function syncPushRegistration(device?: Notifications.DevicePushToken): Promise<PushStatus> {
  const status = await pushStatus();
  if (status !== 'on') return status;
  try {
    await ensurePushChannel();
    return (await register(await thisPhoneToken(device))) ? 'on' : 'unavailable';
  } catch {
    // e.g. a build without Firebase configuration.
    return 'unavailable';
  }
}

/** Ask the system (Android 13+ prompt), then register this phone's push token with the account. */
export async function enablePush(uid: string): Promise<PushStatus> {
  await markPushOffered(uid);
  try {
    await ensurePushChannel();
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && p.canAskAgain !== false) p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return p.canAskAgain === false ? 'denied' : 'off';
    return (await register(await thisPhoneToken())) ? 'on' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Whether this phone is registered to the signed-in account (what Notification settings shows as "On"). */
export async function phoneRegistered(): Promise<boolean> {
  try {
    if ((await pushStatus()) !== 'on') return false;
    const { data, error } = await supabase.from('push_tokens').select('token').eq('token', await thisPhoneToken()).maybeSingle();
    return !error && data !== null;
  } catch {
    return false;
  }
}

/**
 * Re-register when Android/Expo rotates this phone's token. Returns an unsubscribe function.
 * T-1: asking the phone for its token also calls this listener, so asking again from here never ended: the app
 * registered the phone many times a second while it was open. Now the token it was given is used, once per token.
 */
export function watchPushToken(): () => void {
  let last: unknown;
  const sub = Notifications.addPushTokenListener((device) => {
    if (device.data === last) return;
    last = device.data;
    void syncPushRegistration(device).then((s) => {
      if (s !== 'on' && last === device.data) last = undefined; // not stored: try again the next time it is given
    });
  });
  return () => sub.remove();
}

/**
 * Sign-out / account deletion: detach this phone from the account on the server. Uses the stored token (no Expo
 * call); falls back to asking Expo only if none is stored. If the server can't be reached within 5 seconds, the removal
 * goes on, stays pending and is retried. The server also stops pushing to a phone once its sign-in session ends.
 */
export async function disablePushForThisPhone(): Promise<void> {
  clearTimeout(later);
  const known = await store.get(TOKEN_KEY);
  if (known) await store.set(PENDING_KEY, known); // also when RunLime is closed half way
  const job = next(async () => {
    clearTimeout(later); // the phone may have been added while this waited
    let token = await store.get(TOKEN_KEY);
    if (!token && !(await store.get(PENDING_KEY))) token = await thisPhoneToken().catch(() => null); // no notifications on this phone: nothing to remove
    if (token) await store.set(PENDING_KEY, token);
    await store.del(TOKEN_KEY);
    await removePending();
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([job, new Promise((r) => { timer = setTimeout(r, 5_000); })]);
  clearTimeout(timer);
}

export const openSystemSettings = () => void Linking.openSettings();

/**
 * Android's own page for the "Race updates" notifications (Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS, every make of phone).
 * Lock screen, banner and sound are the person's choice there: Android does not let an app change them once the channel exists.
 */
export async function openRaceNoticeSettings(): Promise<void> {
  try {
    await ensurePushChannel();
    await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: Constants.expoConfig?.android?.package ?? '' },
      { key: 'android.provider.extra.CHANNEL_ID', value: PUSH_CHANNEL_ID },
    ]);
  } catch {
    openSystemSettings(); // Android 7, or a phone without that page
  }
}
