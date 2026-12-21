import { requireOptionalNativeModule } from 'expo';
import { AppState, Linking, Platform } from 'react-native';

/**
 * Health Connect (Android 9+, through the Jetpack library; owner message 2026-12-20-02 §4) and Apple Health.
 * Read only. Nothing read here is uploaded.
 */
type Kind = 'STEPS'|'EXERCISE'|'DISTANCE'|'HEART_RATE';
export interface Reader {
  authorise?(activity:'steps'|'workouts'|'withHeart'):Promise<boolean>;
  sdkStatus?():Promise<'available'|'update_required'|'unavailable'|'unsupported'>;
  grantedHealth?():Promise<Kind[]>;
  requestHealth?(kinds:Kind[]):Promise<Kind[]>;
  steps(dates:string[]):Promise<unknown>;
  readWorkouts(days:number,heart:boolean):Promise<unknown>;
}
export const provider = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
/** The free Health Connect app, for Android 9 to 13 (built in from Android 14). */
export const HEALTH_CONNECT_STORE = 'market://details?id=com.google.android.apps.healthdata';
export function openHealthConnectStore() {
  return Linking.openURL(HEALTH_CONNECT_STORE).catch(() =>
    Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'));
}

export function nativeHealth() {
  return requireOptionalNativeModule<Reader>('RunLimeHealth');
}

/** 'install' = Android 9+ without (an up-to-date) Health Connect app: offer the Play Store page or the step sensor. */
export async function healthStatus(): Promise<'available'|'install'|'unsupported'> {
  const native = nativeHealth();
  if (!native) return 'unsupported';
  if (Platform.OS === 'ios') return Number.parseInt(String(Platform.Version)) >= 16 ? 'available' : 'unsupported';
  if (Platform.OS !== 'android' || typeof native.sdkStatus !== 'function') return 'unsupported';
  try {
    const status = await native.sdkStatus();
    return status === 'available' ? 'available' : status === 'unsupported' ? 'unsupported' : 'install';
  } catch {
    return 'unsupported';
  }
}

export async function healthReader(activity:'steps'|'workouts'|'withHeart',prompt:boolean): Promise<Reader|'unsupported'|'install'|'denied'> {
  const native = nativeHealth();
  if (!native || (activity!=='steps' && typeof native.readWorkouts!=='function')) return 'unsupported';
  if (Platform.OS === 'ios') {
    if (Number.parseInt(String(Platform.Version)) < 16) return 'unsupported';
    if (prompt && !await native.authorise?.(activity)) return 'unsupported';
    return native;
  }
  const status = await healthStatus();
  if (status !== 'available') return status;
  const kinds: Kind[] = activity === 'steps' ? ['STEPS'] : activity==='withHeart' ? ['EXERCISE','DISTANCE','HEART_RATE'] : ['EXERCISE','DISTANCE'];
  const granted = prompt ? await askHealth(native,kinds) : await native.grantedHealth!();
  return kinds.every(k => granted.includes(k)) ? native : 'denied';
}

/** How long after RunLime is back on screen a silent permission request is treated as finished. */
export const RETURN_GRACE_MS = 4000;

/**
 * Asks Health Connect, but never waits forever. On the Android 14 emulator (run 50676032513) Health Connect's first-use
 * "Get started" screen returned to RunLime without answering the request, which left the screen on "Checking…" and
 * blocked every later try. So once RunLime has gone to the background (the system screen) and come back, an answer
 * that has not arrived after RETURN_GRACE_MS is read from what is granted now.
 */
function askHealth(native:Reader,kinds:Kind[]):Promise<Kind[]> {
  return new Promise<Kind[]>((resolve,reject) => {
    let done = false;
    let left = false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const finish = (fn:() => void) => { if (done) return; done = true; clearTimeout(timer); sub.remove(); fn(); };
    const sub = AppState.addEventListener('change',state => {
      if (state !== 'active') { left = true; clearTimeout(timer); return; }
      if (!left) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void native.grantedHealth!().then(g => finish(() => resolve(g)),e => finish(() => reject(e)));
      },RETURN_GRACE_MS);
    });
    native.requestHealth!(kinds).then(g => finish(() => resolve(g)),e => finish(() => reject(e)));
  });
}
