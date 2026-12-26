import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActivityType, TimeEveryMin, VoiceMode } from '@runlime/shared/runs';
import { settled } from './removals';

/**
 * Tracker preferences, stored on this phone only.
 * Body weight (optional) is used only to estimate calories and is never sent to RunLime (owner decision).
 */
const AUTO_PAUSE = 'runlime.autoPause.v1';
/** Up to build 10: one weight for the whole phone. Now one per account (FA-09). */
const OLD_WEIGHT = 'runlime.weightKg.v1';
const weightKey = (user: string) => `runlime.weightKg.v2.${user}`;
const STEPS_ASKED = 'runlime.stepsAsked.v1';
const VOICE = 'runlime.voice.v1';
const VOICE_MODE = 'runlime.voiceMode.v2';
const VOICE_EVERY = 'runlime.voiceEvery.v2';
const VOICE_TIME = 'runlime.voiceTime.v2';
const ACTIVITY = 'runlime.activity.v1';

export async function getAutoPause(): Promise<boolean> {
  return (await AsyncStorage.getItem(AUTO_PAUSE)) !== 'off'; // on by default
}
export async function setAutoPausePref(on: boolean) {
  await AsyncStorage.setItem(AUTO_PAUSE, on ? 'on' : 'off');
}
export async function getWeightKg(user: string | null | undefined): Promise<number | null> {
  if (!user) return null;
  const old = await AsyncStorage.getItem(OLD_WEIGHT);
  if (old !== null) {
    // Belongs to the account signed in when this version first runs; signing in with another account removes it first.
    if ((await AsyncStorage.getItem(weightKey(user))) === null) await AsyncStorage.setItem(weightKey(user), old);
    await AsyncStorage.removeItem(OLD_WEIGHT);
  }
  const v = Number(await AsyncStorage.getItem(weightKey(user)));
  return Number.isFinite(v) && v >= 30 && v <= 250 ? v : null;
}
export const dropOldWeight = () => AsyncStorage.removeItem(OLD_WEIGHT);
export async function setWeightKg(user: string, kg: number | null) {
  if (kg === null) await AsyncStorage.multiRemove([weightKey(user), OLD_WEIGHT]);
  else await AsyncStorage.setItem(weightKey(user), String(kg));
  settled(user, 'weight');
}
export async function stepsPermissionAsked(): Promise<boolean> {
  return (await AsyncStorage.getItem(STEPS_ASKED)) === 'yes';
}
export async function markStepsPermissionAsked() {
  await AsyncStorage.setItem(STEPS_ASKED, 'yes');
}

/** Slice 6.28: the voice coach settings, stored on this phone. */
export interface VoicePrefs {
  mode: VoiceMode;
  every: 'km' | 'half';
  timeEveryMin: TimeEveryMin;
}
/**
 * Defaults (owner message 2026-12-13-06 §2): "Updates + motivation" for new users, Off for existing users. On this
 * phone, "existing" means RunLime has saved run settings here before (a run was started, or spoken updates were set).
 * Someone who used 6.16 spoken updates keeps them as "Updates only" with the same distance.
 */
export async function getVoicePrefs(): Promise<VoicePrefs> {
  const got = Object.fromEntries(await AsyncStorage.multiGet([VOICE_MODE, VOICE_EVERY, VOICE_TIME, VOICE, AUTO_PAUSE, STEPS_ASKED, OLD_WEIGHT]));
  const mode = got[VOICE_MODE];
  if (mode === 'off' || mode === 'updates' || mode === 'coach') {
    const t = Number(got[VOICE_TIME]);
    return { mode, every: got[VOICE_EVERY] === 'half' ? 'half' : 'km', timeEveryMin: t === 5 || t === 10 ? t : 0 };
  }
  const old = got[VOICE];
  const existing = old != null || got[AUTO_PAUSE] != null || got[STEPS_ASKED] != null || got[OLD_WEIGHT] != null;
  const first: VoicePrefs = {
    mode: old === 'km' || old === 'half' ? 'updates' : existing ? 'off' : 'coach',
    every: old === 'half' ? 'half' : 'km',
    timeEveryMin: 0,
  };
  await setVoicePrefs(first);
  return first;
}
/**
 * Owner, 14 Dec (answer to the 14 Dec report): the motivation lines (docs/phase-6/VOICE-LINES.md) stay a draft and
 * are not used until the owner approves them. Setting `voice.motivation_lines_approved` (public, default false; read
 * as false when it can't be read). Until then "Updates + motivation" is not offered and a saved "coach" choice
 * (the new-user default) speaks as "Updates only"; once approved it becomes "Updates + motivation" with no new APK.
 */
export const MOTIVATION_APPROVED_SETTING = 'voice.motivation_lines_approved';
export function effectiveVoiceMode(mode: VoiceMode, motivationApproved: boolean): VoiceMode {
  return mode === 'coach' && !motivationApproved ? 'updates' : mode;
}
export function voiceModesOffered(motivationApproved: boolean): VoiceMode[] {
  return motivationApproved ? ['off', 'updates', 'coach'] : ['off', 'updates'];
}
export async function setVoicePrefs(p: VoicePrefs) {
  await AsyncStorage.multiSet([
    [VOICE_MODE, p.mode],
    [VOICE_EVERY, p.every],
    [VOICE_TIME, String(p.timeEveryMin)],
  ]);
}
/** Run or Walk: the last choice on Start (run by default). */
export async function getActivity(): Promise<ActivityType> {
  return (await AsyncStorage.getItem(ACTIVITY)) === 'walk' ? 'walk' : 'run';
}
export async function setActivity(a: ActivityType) {
  await AsyncStorage.setItem(ACTIVITY, a);
}
export async function clearRunPrefs() {
  await AsyncStorage.multiRemove([AUTO_PAUSE, OLD_WEIGHT, STEPS_ASKED, VOICE, VOICE_MODE, VOICE_EVERY, VOICE_TIME, ACTIVITY]);
}
