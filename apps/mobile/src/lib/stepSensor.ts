import { PermissionsAndroid, Platform } from 'react-native';
import { pruneSamples, sensorDays } from '@runlime/shared/training';
import { nativeHealth } from './healthReader';

/**
 * The phone's step sensor, when Health Connect is missing or refused (owner message 2026-12-20-02 §4), with a reading
 * about every 15 minutes while the steps switch is on (2026-12-20-04 §2). Readings stay on this phone.
 */
export const SENSOR_LABEL = 'this phone’s step sensor';
/** Shown on the step-sensor permission screen and while sensor steps are on (owner message 2026-12-20-04 §2). */
export const BATTERY_NOTE = 'Battery: while steps are on, RunLime takes a step reading about every 15 minutes in the background. It uses very little battery and no location. Turn steps off on this screen to stop it at once.';

interface SensorModule {
  hasStepSensor():Promise<boolean>;
  sampleSteps(owner:string):Promise<unknown>;
  stepSamples(owner:string):Promise<unknown>;
  startStepSampling(owner:string):Promise<void>;
  stopStepSampling(owner:string,clear:boolean):Promise<void>;
  samplingStatus():Promise<{ at:number|null; result:string|null }>;
}
function sensorModule() {
  const native = nativeHealth() as unknown as Partial<SensorModule> | null;
  return Platform.OS === 'android' && native && typeof native.hasStepSensor === 'function' ? native as SensorModule : null;
}

export async function hasStepSensor() {
  const native = sensorModule();
  try { return !!native && await native.hasStepSensor(); } catch { return false; }
}

/** Android 10+ asks for "Physical activity" (ACTIVITY_RECOGNITION, already used for steps during a run). */
export async function sensorAllowed(prompt:boolean): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (Number(Platform.Version) < 29) return true;
  const permission = PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION;
  if (await PermissionsAndroid.check(permission)) return true;
  if (!prompt) return false;
  return await PermissionsAndroid.request(permission) === PermissionsAndroid.RESULTS.GRANTED;
}

export async function startSensor(owner:string) {
  const native = sensorModule();
  if (!native) throw new Error('No step sensor');
  await native.startStepSampling(owner);
}

/** The off switch: stops the 15-minute reading at once and deletes this account's readings. */
export async function stopSensor(owner:string) {
  await sensorModule()?.stopStepSampling(owner,true);
}

/** Takes a reading now (the screen is open), then turns all readings into daily totals for the dates asked. */
export async function sensorHistory(owner:string,dates:string[],now:string) {
  const native = sensorModule();
  if (!native) throw new Error('No step sensor');
  await native.sampleSteps(owner).catch(() => null);
  const samples = pruneSamples(await native.stepSamples(owner),now,dates.length);
  return sensorDays(samples,dates);
}

export async function samplingStatus() {
  return await sensorModule()?.samplingStatus().catch(() => null) ?? null;
}

/** Three missed 15-minute readings in a row. */
export const STOPPED_AFTER_MS = 45 * 60 * 1000;

/**
 * True when the background reading looks stopped: nothing from it for 45 minutes, or Android withheld the sensor from
 * it. Only the background reading writes this status; the reading taken when the app opens does not, so opening the
 * app cannot hide a stopped reading.
 */
export function readingsStopped(status:{ at:number|null; result:string|null }|null, now:number) {
  if (!status || status.at == null) return false;
  return now - status.at > STOPPED_AFTER_MS || status.result === 'no-event';
}

/** Owner message 2026-12-21-01 (Redmi, HyperOS 3.0): what to change when the phone stops the background reading. */
export const STOPPED_HELP = 'Background step readings have stopped. Some phones, such as Xiaomi phones with HyperOS, stop apps in the background to save battery. To keep them going: in Settings › Apps › Permissions › Background autostart, turn RunLime on, and in Settings › Apps › RunLime, set Battery saver to “No restrictions”. Your totals still update when you open RunLime; days without readings are marked partial.';
