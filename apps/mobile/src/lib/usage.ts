import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { supabase } from './supabase';

/**
 * Slice 6.29 (owner message 2026-12-13-07): privacy-friendly usage counts.
 * Only totals per feature are sent ("screen:race/[id]": 3, "run.start.walk": 1), at most every few minutes and when
 * the app goes to the background. Screen names are route patterns, never ids. No user id, device id, advertising id
 * or location is attached (the server table has no column for them), and no third-party analytics service is used.
 * People can turn it off in Settings; the owner can turn it off for everyone (setting usage.enabled).
 */
const PREF = 'runlime.usageCounts.v1';
const FLUSH_EVERY_MS = 5 * 60 * 1000;
export const FEATURE_KEY = /^[a-z0-9_.:/[\]-]{1,64}$/;

let counts: Record<string, number> = {};
let enabled: boolean | null = null; // null until read from the phone
let choice = 0; // goes up every time someone turns counts off
let lastFlush = Date.now();
let current: string | null = null;
let previous: string | null = null;

export async function usageCountsOn(): Promise<boolean> {
  enabled = (await AsyncStorage.getItem(PREF).catch(() => null)) !== 'off';
  return enabled;
}

export async function setUsageCountsOn(on: boolean): Promise<void> {
  enabled = on;
  if (!on) {
    counts = {};
    choice++; // FA-21: a send under way must not bring its counts back
  }
  await AsyncStorage.setItem(PREF, on ? 'on' : 'off').catch(() => undefined);
}

/** Expo Router segments → a route pattern: ["(app)", "race", "[id]"] → "race/[id]"; groups dropped; home is "index". */
export function screenPattern(segments: readonly string[]): string {
  const parts = segments.filter((s) => s && !(s.startsWith('(') && s.endsWith(')')));
  const name = parts.join('/').toLowerCase() || 'index';
  return name.replace(/[^a-z0-9_./[\]-]/g, '').slice(0, 56) || 'index';
}

/** Counts one use of a feature (kept in memory until the next send). */
export function countUsage(feature: string): void {
  if (enabled === false || !FEATURE_KEY.test(feature)) return;
  counts[feature] = (counts[feature] ?? 0) + 1;
  if (Date.now() - lastFlush > FLUSH_EVERY_MS) void flushUsage();
}

/** Called on every screen change. Also remembers the screen before, so feedback can say where it was sent from. */
export function countScreen(segments: readonly string[]): void {
  const name = screenPattern(segments);
  if (name === current) return;
  previous = current;
  current = name;
  countUsage(`screen:${name}`);
}

/** The screen someone was on before opening Send feedback (a route pattern, shown to them before sending). */
export function screenBefore(feedbackScreen = 'feedback'): string | null {
  return current === feedbackScreen ? previous : current;
}

export async function flushUsage(): Promise<void> {
  lastFlush = Date.now();
  if (enabled === null) await usageCountsOn();
  const batch = counts;
  const during = choice;
  counts = {};
  if (!enabled || Object.keys(batch).length === 0) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session || during !== choice) return; // counts are dropped when signed out or turned off meanwhile
    const { error } = await supabase.rpc('record_usage', { p_counts: batch });
    if (error) throw error;
  } catch {
    if (during !== choice) return;
    // Put them back for the next try (bounded: at most 100 features are kept).
    for (const [k, n] of Object.entries(batch)) {
      if (k in counts || Object.keys(counts).length < 100) counts[k] = (counts[k] ?? 0) + n;
    }
  }
}

let started = false;
/** Starts the background send (once per app process). */
export function startUsageCounts(): void {
  if (started) return;
  started = true;
  void usageCountsOn();
  AppState.addEventListener('change', (s) => {
    if (s === 'background') void flushUsage();
  });
}

/** Test helper. */
export function _resetUsageForTests(): void {
  counts = {};
  enabled = null;
  current = null;
  previous = null;
  lastFlush = Date.now();
  started = false;
}
export const _pendingUsage = () => ({ ...counts });
