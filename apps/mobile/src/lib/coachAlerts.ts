import { coachRules } from '@runlime/shared/training';
import { Platform } from 'react-native';
import { NUDGE_ID } from './coachWeather';

type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/**
 * Train for an event (21-11 §5): a local notification when the calendar race behind a plan is re-dated, postponed,
 * cancelled or back on. Posted by this phone only (nothing about the plan is sent to RunLime); the text names no
 * body data, only that the plan moved or paused. Android and iOS.
 */
export const COACH_CHANNEL_ID = 'coach';
let channel: Promise<void> | undefined;
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channel ??= notifications().setNotificationChannelAsync(COACH_CHANNEL_ID, {
    name: 'Coach', description: 'When the race behind your Coach plan changes date or is cancelled',
    importance: notifications().AndroidImportance.DEFAULT,
  }).then(() => undefined, () => { channel = undefined; });
  return channel;
}
export async function coachAlert(title: string, body: string) {
  try {
    await ensureChannel();
    await notifications().scheduleNotificationAsync({ content: { title, body }, trigger: Platform.OS === 'android' ? { channelId: COACH_CHANNEL_ID } : null });
  } catch {
    // Notifications off: the plan screen shows the same message.
  }
}

/**
 * "Keep it going" (21-11 §7): one quiet-weeks notice at 09:00 Trinidad and Tobago time on `date`, moved each time the
 * app opens or an outing is saved; null cancels it. The lock-screen text names no plan or body detail.
 */
export async function scheduleNudge(date: string | null) {
  try {
    const n = notifications();
    await n.cancelScheduledNotificationAsync(NUDGE_ID).catch(() => undefined);
    if (!date) return;
    await ensureChannel();
    await n.scheduleNotificationAsync({
      identifier: NUDGE_ID,
      content: { title: coachRules.wording.nudgeNoticeTitle, body: coachRules.wording.nudgeNotice },
      trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: new Date(`${date}T09:00:00-04:00`), ...(Platform.OS === 'android' ? { channelId: COACH_CHANNEL_ID } : {}) },
    });
  } catch {
    // Notifications off: the Coach screen shows the same nudge.
  }
}
