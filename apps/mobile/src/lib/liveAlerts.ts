import { Platform } from 'react-native';

// Loaded only when a notification is posted, so the tracker (which imports this file) does not load it at start.
type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/**
 * MR7-01 (owner messages 2026-12-21-04/-05): tells the runner when live sharing has had no accepted fix for 2 minutes,
 * and again when it resumes. The text never contains a position. Local notification only (nothing is sent to a server).
 */
export const LIVE_CHANNEL_ID = 'live-sharing';
export const NO_SIGNAL_MS = 2 * 60 * 1000;
export const NO_SIGNAL = { title:'Live sharing has no signal', body:'Your followers see your last position and its time. Sharing resumes when your phone reconnects.' };
export const SIGNAL_BACK = { title:'Live sharing is back', body:'Your followers can see your position again.' };

let channel: Promise<void> | undefined;
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  const Notifications = notifications();
  channel ??= Notifications.setNotificationChannelAsync(LIVE_CHANNEL_ID,{
    name:'Live sharing',
    description:'When live position sharing loses or gets back its signal',
    importance:Notifications.AndroidImportance.HIGH,
  }).then(() => undefined,() => { channel = undefined; });
  return channel;
}

export async function liveAlert(message: { title:string; body:string }) {
  try {
    await ensureChannel();
    await notifications().scheduleNotificationAsync({
      content:{ title:message.title, body:message.body },
      trigger:Platform.OS === 'android' ? { channelId:LIVE_CHANNEL_ID } : null,
    });
  } catch {
    // Notifications off or unavailable: the run screen still shows the state.
  }
}

/** "Last update N min ago" in a warning style once the newest position is older than the stale time (45 s). */
export function lastUpdate(at:string, now:number, staleSeconds:number) {
  const age = Math.max(0,Math.floor((now - Date.parse(at))/1000));
  if (age < staleSeconds) return undefined;
  const mins = Math.floor(age/60);
  return mins < 1 ? 'Last update '+age+' s ago' : 'Last update '+mins+' min ago';
}
