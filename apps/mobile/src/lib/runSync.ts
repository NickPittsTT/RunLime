import { z } from 'zod';
import type { SpeedStatus } from '@runlime/shared/runs';
import { NOT_LINKED, deleteLocalRun, localRuns, markSynced, unsyncedRuns, type LocalRun } from './runDb';
import { supabase } from './supabase';

/** Network calls never wait forever: on a weak race-day signal a lost reply must not freeze the screen or the queue. */
// Same as the request's own time limit (lib/http.ts REQUEST_TIMEOUT_MS): giving up earlier threw away replies that were
// on their way (Expo-built APKs, message 2026-12-12-03 §3.5: "Saved." after 53 s or not at all, the run on the server).
export const UPLOAD_TIMEOUT_MS = 30_000;
export const LOAD_TIMEOUT_MS = 10_000;
function withTimeout<T>(p: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    Promise.resolve(p).then(
      (v) => (clearTimeout(timer), resolve(v)),
      () => (clearTimeout(timer), resolve(fallback)),
    );
  });
}

type SyncResult = { uploaded: number; waiting: number };
let inflight: Promise<SyncResult> | null = null;

/**
 * Uploads finished runs that haven't reached the server yet (the outbox). Safe to call any time; retries later.
 * Calls made while an upload is running share it, so a run is never sent twice at once. Uploads are idempotent
 * (the phone's run id), so a reply lost after the server saved the run is harmless: the next try updates it.
 */
export function syncRuns(): Promise<SyncResult> {
  inflight ??= uploadPending().finally(() => {
    inflight = null;
  });
  return inflight;
}

async function uploadPending(): Promise<SyncResult> {
  let uploaded = 0;
  const pending = unsyncedRuns();
  for (const r of pending) {
    const { synced: _s, event_id: choice, ...payload } = r;
    // The runner's "Link this run to [race]" choice; nothing sent = the server links by time (older runs).
    const link = choice === null ? {} : { link_event_id: choice === NOT_LINKED ? null : choice };
    // Promise.resolve: the request is sent once (a Supabase query runs again on every .then).
    const call: Promise<{ error: unknown }> = Promise.resolve(
      supabase.rpc('upsert_run', { p_run: { ...payload, ...link, device_meta: { app: 'runlime-android' } } }),
    );
    // A reply that arrives after we stopped waiting still counts: the server saved the run, so the phone marks it saved
    // (the run page re-reads it on its next try).
    call.then(
      (res) => {
        if (!res.error) markSynced(r.id);
      },
      () => undefined,
    );
    const { error } = await withTimeout<{ error: unknown }>(call, UPLOAD_TIMEOUT_MS, { error: { message: 'timeout' } });
    if (error) break; // offline, slow or refused: keep it for the next try
    uploaded++; // marked saved by the reply handler above, which runs first
  }
  return { uploaded, waiting: pending.length - uploaded };
}

const serverRun = z.object({
  id: z.string(),
  started_at: z.string(),
  ended_at: z.string(),
  distance_m: z.number(),
  moving_seconds: z.number(),
  elapsed_seconds: z.number(),
  avg_pace_sec_per_km: z.number().nullable(),
  splits: z.array(z.number()),
  steps: z.number().nullable(),
  calories_est: z.number().nullable(),
  calories_basis: z.enum(['weight', 'general']).nullable(),
  route_polyline: z.string().nullable(),
  route_times_s: z.array(z.number()).nullable().optional(),
  point_count: z.number(),
  event_id: z.string().nullable(),
  events: z.object({ name: z.string(), timezone: z.string().optional() }).nullable().optional(),
  check_in_id: z.string().nullish(),
  speed_status: z.enum(['counted', 'review', 'approved', 'excluded', 'rejected']).optional(),
  shoe_id: z.string().nullable().optional(),
  activity_type: z.enum(['run', 'walk']).optional(),
});
export type RunItem = LocalRun & { check_in_id?: string | null; raceName: string | null; raceTimezone?: string; speedStatus?: SpeedStatus; shoeId?: string | null };

/** History: runs on the server plus any on this phone that are still waiting to upload. Newest first. */
export async function loadRuns(): Promise<{ runs: RunItem[]; offline: boolean }> {
  const local = localRuns();
  const { data, error } = await withTimeout<{ data: unknown; error: unknown }>(
    supabase
      .from('runs')
      .select('id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits, steps, calories_est, calories_basis, route_polyline, route_times_s, point_count, event_id, events(name, timezone), check_in_id, speed_status, shoe_id, activity_type')
      .order('started_at', { ascending: false })
      .limit(500),
    LOAD_TIMEOUT_MS,
    { data: null, error: { message: 'timeout' } },
  );
  if (error || !Array.isArray(data)) return { runs: local.map((r) => ({ ...r, raceName: null })), offline: true };
  const server = z.array(serverRun).safeParse(data);
  if (!server.success) return { runs:local.map(r=>({...r,raceName:null})), offline:true };
  const fromServer: RunItem[] = server.data.map((r) => ({ ...r, route_polyline: r.route_polyline ?? '', synced: true, raceName: r.events?.name ?? null, raceTimezone: r.events?.timezone, speedStatus: r.speed_status, shoeId: r.shoe_id ?? null }));
  const ids = new Set(fromServer.map((r) => r.id));
  const waiting = local.filter((r) => !r.synced && !ids.has(r.id)).map((r) => ({ ...r, raceName: null }));
  return { runs: [...waiting, ...fromServer].sort((a, b) => b.started_at.localeCompare(a.started_at)), offline: false };
}

const totalsSchema = z.object({
  runs: z.number(),
  distance_m: z.number(),
  moving_seconds: z.number(),
  races_attended: z.number(),
  per_race: z.array(z.object({ event_id: z.string(), name: z.string(), starts_at: z.string(), runs: z.number(), distance_m: z.number(), moving_seconds: z.number() })),
});
export type ServerTotals = z.infer<typeof totalsSchema>;
export async function loadTotals(): Promise<ServerTotals | null> {
  const { data, error } = await supabase.rpc('my_run_totals');
  if (error) return null;
  const parsed = totalsSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export async function deleteRun(id: string): Promise<boolean> {
  const { error } = await supabase.rpc('delete_run', { p_id: id });
  if (error) return false;
  deleteLocalRun(id);
  return true;
}

const linkSchema = z.object({ event_id: z.string(), name: z.string() }).nullable();
/** The race a run started now would count for (checked in, inside its window); null if none or offline. */
export async function raceToLink(): Promise<{ eventId: string; name: string } | null> {
  const { data, error } = await withTimeout<{ data: unknown; error: unknown }>(supabase.rpc('my_race_to_link'), LOAD_TIMEOUT_MS, { data: null, error: { message: 'timeout' } });
  if (error) return null;
  const parsed = linkSchema.safeParse(data ?? null);
  return parsed.success && parsed.data ? { eventId: parsed.data.event_id, name: parsed.data.name } : null;
}
