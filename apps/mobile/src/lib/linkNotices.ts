import { Platform } from 'react-native';

// Loaded only when needed, so the tracker (which reaches this file) does not load it at start.
type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/** The emergency link's own notifications. All local; none contains a place. */
const CHANNEL = 'emergency-link';
const ASK = 'runlime-elink-ask';
const ENDING = 'runlime-elink-ending';
const CARD = 'runlime-elink-on';
export const ASK_AFTER_MS = 3 * 3600_000;
export const ENDING_BEFORE_MS = 15 * 60_000;
const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

async function channel() {
  if (Platform.OS !== 'android') return;
  const N = notifications();
  await N.setNotificationChannelAsync(CHANNEL, { name: 'Emergency link', description: 'While you share where you are with an emergency link', importance: N.AndroidImportance.HIGH, lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC });
}
const onChannel = () => (Platform.OS === 'android' ? { channelId: CHANNEL } : {});

/** Books the question at 3 hours and the reminder before the end with the phone, so they come with RunLime closed too. */
export async function bookLinkNotices(started: number, expires: number) {
  try {
    await channel();
    const N = notifications();
    const book = (identifier: string, at: number, title: string, body: string) =>
      N.scheduleNotificationAsync({ identifier, content: { title, body }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(at), ...onChannel() } });
    await book(ASK, started + ASK_AFTER_MS, 'Do you still need your emergency link?', `It is on, and stays on until ${clock(expires)} unless you stop it. Open RunLime to stop sharing.`);
    await book(ENDING, expires - ENDING_BEFORE_MS, `Your emergency link ends at ${clock(expires)}`, 'Still need it? Open Emergency in RunLime and start a new link.');
  } catch {
    // Notifications off: the app shows both itself when it is open.
  }
}
export async function dropLinkNotices() {
  try {
    await Promise.all([ASK, ENDING].map((id) => notifications().cancelScheduledNotificationAsync(id)));
  } catch {
    // nothing booked
  }
}

/**
 * While a run records, Android's location notification speaks about the run, so the link gets an ongoing one of its own.
 * Without a run that notification is the link's own (tracker.ts) and this one is not needed.
 */
export async function showLinkCard(on: boolean, expires = 0) {
  if (Platform.OS !== 'android') return;
  try {
    if (!on) return await notifications().dismissNotificationAsync(CARD);
    await channel();
    await notifications().scheduleNotificationAsync({
      identifier: CARD,
      content: { title: 'You are sharing where you are', body: `Your emergency link is on until ${clock(expires)}. Open RunLime to stop sharing.`, sticky: true, autoDismiss: false, sound: false },
      trigger: { channelId: CHANNEL },
    });
  } catch {
    // Notifications off: the notice in the app still shows.
  }
}
