import { Platform } from 'react-native';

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
