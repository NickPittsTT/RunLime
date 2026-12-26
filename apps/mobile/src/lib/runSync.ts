import { z } from 'zod';
import { personalBests, type PersonalBest, type SpeedStatus } from '@runlime/shared/runs';
import { Platform } from 'react-native';
import { NOT_LINKED, deletionDone, deletionsOf, localRuns, markAttention, markPhoneOnly, markSynced, runOwner, unsyncedRuns, uploadSent, uploadsSettled, wishDeleted, type LocalRun } from './runDb';
import { config } from './config';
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

/** uploaded this pass · waiting = runs on this phone not yet on the server · attention = of those, refused by the server. */
export type SyncResult = { uploaded: number; waiting: number; attention: number };
/** One running pass per account (MR7-15): the next account never waits for, or shares, the previous one's. */
const inflight = new Map<string, Promise<SyncResult>>();

/**
 * Uploads finished runs that haven't reached the server yet (the outbox). Safe to call any time; retries later.
 * Calls made while an upload is running share it, so a run is never sent twice at once. Uploads are idempotent
 * (the phone's run id), so a reply lost after the server saved the run is harmless: the next try updates it.
 */
export async function syncRuns(): Promise<SyncResult> {
  const owner = runOwner();
  if (!owner) return { uploaded: 0, waiting: 0, attention: 0 };
  const running = inflight.get(owner);
  if (running) return running;
  const pass = uploadPending(owner).finally(() => inflight.delete(owner));
  inflight.set(owner, pass);
  return pass;
}

/**
 * MR7-15 (IR-01 retest): the sign-in token of `owner`, or null when someone else (or no one) is signed in now. Each
 * upload carries this token itself, so even an account change between this check and the request cannot send the run
 * under the other account: the server takes the account from the token.
 */
async function tokenOf(owner: string): Promise<string | null> {
  const res = await withTimeout(supabase.auth.getSession(), LOAD_TIMEOUT_MS, null);
  const s = res?.data.session;
  return s?.user.id === owner && runOwner() === owner ? s.access_token : null;
}

type UploadError = { message?: string; code?: string; status?: number } | null | undefined;
/**
 * IR-02 (owner message 2026-12-21-15): what an upload error means.
 * - `stop`: the service, the network or the session (offline, timeout, 5xx, 401/408/429, expired or missing sign-in,
 *   connection or load errors): stop this pass and try everything again later.
 * - `refused`: the server checked this record and refused it (invalid data 22xxx, constraint 23xxx, raised P0xxx,
 *   not allowed 42501, or a 400/403/404/409/422 reply with a code): mark it "needs attention" and go on to the next.
 * Anything unknown counts as `stop` (never lose a run to a guess).
 */
export function classifyUploadError(error: UploadError, status?: number): 'stop' | 'refused' {
  const code = error?.code ?? '';
  const http = status ?? error?.status ?? 0;
  if (!error || error.message === 'timeout' || !http || http >= 500 || [401, 408, 429].includes(http)) return 'stop';
  if (/^PGRST3/.test(code) || code === '28000' || /^(08|40|53|57)/.test(code)) return 'stop';
  if (/^(22|23|P0)/.test(code) || code === '42501') return 'refused';
  if ([400, 403, 404, 409, 422].includes(http) && code) return 'refused';
  return 'stop';
}

/** MR-IR-08: the phone's own platform and app version, not a fixed "runlime-android" (iOS-ready). */
export const deviceMeta = () => ({ app: `runlime-${Platform.OS}`, platform: Platform.OS, version: config.appVersion ?? 'unknown' });

const deleting = new Map<string, Promise<unknown>>();
/**
 * IR13-02: asks the server to delete what this account deleted on this phone. A run leaves the list only when the server did it and
 * no upload of that run, sent before, can still arrive; until then it is asked again (here, and at every pass of the queue).
 */
function sendDeletions(owner: string): Promise<unknown> {
  const run = (deleting.get(owner) ?? Promise.resolve()).then(async () => {
    for (const id of deletionsOf(owner)) {
      const token = await tokenOf(owner);
      if (!token) return;
      const settled = uploadsSettled(id); // before asking: an upload on its way may land after this delete
      const call: Promise<{ error: UploadError; status?: number }> = Promise.resolve(supabase.rpc('delete_run', { p_id: id }).setHeader('Authorization', `Bearer ${token}`));
      const { error, status } = await withTimeout<{ error: UploadError; status?: number }>(call, LOAD_TIMEOUT_MS, { error: { message: 'timeout' } });
      if (!error && settled) deletionDone(id);
      if (error && classifyUploadError(error, status) === 'stop') return;
    }
  }).catch(() => undefined);
  deleting.set(owner, run);
  return run;
}
const isDeleted = (owner: string, id: string) => deletionsOf(owner).includes(id);

async function uploadPending(owner: string): Promise<SyncResult> {
  let uploaded = 0;
  const pending = unsyncedRuns();
  const deletions = sendDeletions(owner);
  for (const r of pending) {
    if (r.attention || r.phone_only) continue; // refused before: waits for Retry on its page, never blocks the others
    const token = await tokenOf(owner);
    if (!token) break; // the account changed (or signed out): its runs wait for its next sign-in
    const { synced: _s, attention: _a, phone_only: _p, event_id: choice, ...payload } = r;
    // The runner's "Link this run to [race]" choice; nothing sent = the server links by time (older runs).
    const link = choice === null ? {} : { link_event_id: choice === NOT_LINKED ? null : choice };
    if (!unsyncedRuns().some((x) => x.id === r.id)) continue; // deleted while it waited here (IR13-02)
    const answered = uploadSent(r.id);
    // Promise.resolve: the request is sent once (a Supabase query runs again on every .then).
    const call: Promise<{ error: UploadError; status?: number }> = Promise.resolve(
      supabase.rpc('upsert_run', { p_run: { ...payload, ...link, device_meta: deviceMeta() } }).setHeader('Authorization', `Bearer ${token}`),
    );
    // A reply that arrives after we stopped waiting still counts: the server saved the run, so the phone marks it saved
    // (the run page re-reads it on its next try).
    call.then(
      (res) => {
        if (!res.error) markSynced(r.id);
        if (res.error && !((res.status ?? 0) >= 400 && (res.status ?? 0) < 500)) return; // it may have arrived all the same
        answered();
        if (isDeleted(owner, r.id)) void sendDeletions(owner); // deleted meanwhile: the server has it now
      },
      () => undefined,
    );
    const res = await withTimeout<{ error: UploadError; status?: number }>(call, UPLOAD_TIMEOUT_MS, { error: { message: 'timeout' } });
    if (res.error) {
      if (classifyUploadError(res.error, res.status) === 'stop') break; // offline, slow or signed out: all wait for the next try
      markAttention(r.id, res.error.message || 'The server could not accept this run.');
      continue;
    }
    uploaded++; // marked saved by the reply handler above, which runs first
  }
  await deletions;
  if (runOwner() !== owner) return { uploaded, waiting: 0, attention: 0 }; // never count another account's runs
  const left = unsyncedRuns().filter((x) => !x.phone_only);
  return { uploaded, waiting: left.length, attention: left.filter((x) => x.attention).length };
}

/** IR-02: "Try again" on a run that needs attention: clear the mark and run the queue. */
export async function retryRun(id: string): Promise<SyncResult> {
  markPhoneOnly(id, false);
  markAttention(id, null);
  return syncRuns();
}
/** Runs of the signed-in account not yet on the server (IR-01 sign-out warning); not those kept on the phone only. */
export const pendingRuns = () => unsyncedRuns().filter((r) => !r.phone_only).length;

/** MR7-10: why the server refused a run, in plain words (the server's own text is for developers). */
export function plainReason(reason: string): string {
  const known: [RegExp, string][] = [
    [/distance is not valid/i, 'Its distance is longer than RunLime accepts for one run, or could not be read.'],
    [/duration is not valid|time is longer/i, 'Its moving time does not fit between its start and finish times.'],
    [/run times are not valid|ended_at/i, 'Its start or finish time is not right. Check that the date and time on this phone are correct.'],
    [/route breaks|route_|point_count/i, 'Its recorded route could not be read.'],
    [/not included in your plan/i, 'The run tracker is not part of your plan at the moment.'],
    [/run not found|duplicate key/i, 'A run with the same id is already saved for another account.'],
    [/row-level security|permission denied/i, 'Your account is not allowed to save it at the moment.'],
  ];
  return known.find(([r]) => r.test(reason))?.[1] ?? 'Something in this run did not pass RunLime’s checks.';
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
  route_breaks: z.array(z.number()).nullable().optional(),
  missing_seconds: z.number().nullable().optional(),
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
  const owner = runOwner() ?? '';
  const deleted = deletionsOf(owner);
  const { data, error } = await withTimeout<{ data: unknown; error: unknown }>(
    supabase
      .from('runs')
      .select('id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits, steps, calories_est, calories_basis, route_polyline, route_times_s, route_breaks, missing_seconds, point_count, event_id, events(name, timezone), check_in_id, speed_status, shoe_id, activity_type')
      .order('started_at', { ascending: false })
      .limit(500),
    LOAD_TIMEOUT_MS,
    { data: null, error: { message: 'timeout' } },
  );
  if (error || !Array.isArray(data)) return { runs: local.map((r) => ({ ...r, raceName: null })), offline: true };
  const server = z.array(serverRun).safeParse(data);
  if (!server.success) return { runs:local.map(r=>({...r,raceName:null})), offline:true };
  const gone = new Set([...deleted, ...deletionsOf(owner)]); // IR13-02: the server may not know yet
  const fromServer: RunItem[] = server.data.filter((r) => !gone.has(r.id)).map((r) => ({ ...r, route_polyline: r.route_polyline ?? '', synced: true, raceName: r.events?.name ?? null, raceTimezone: r.events?.timezone, speedStatus: r.speed_status, shoeId: r.shoe_id ?? null }));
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

/** IR-06: My Stats numbers. Totals include walks; personal bests are from counted runs only. */
export type RunStats = { runs: number; walks: number; distance_m: number; moving_seconds: number; pbs: PersonalBest[]; fromServer: boolean; /** null: not known here (IR13-10). */ racesAttended: number | null };
const statsSchema = z.object({
  runs: z.number(),
  walks: z.number(),
  distance_m: z.number(),
  moving_seconds: z.number(),
  races_attended: z.number(),
  on_server: z.array(z.string()),
  pbs: z.array(z.object({ km: z.number(), seconds: z.number(), run_id: z.string(), started_at: z.string() })),
});

/** Stats worked out on the phone from a list of runs (offline fallback; also the rule the server follows). */
export function statsOf(runs: Pick<RunItem, 'id' | 'started_at' | 'distance_m' | 'moving_seconds' | 'splits' | 'activity_type' | 'speedStatus'>[], fromServer = false): RunStats {
  const walks = runs.filter((r) => r.activity_type === 'walk').length;
  return {
    runs: runs.length - walks,
    walks,
    distance_m: runs.reduce((t, r) => t + r.distance_m, 0),
    moving_seconds: runs.reduce((t, r) => t + r.moving_seconds, 0),
    pbs: personalBests(runs.filter((r) => r.activity_type !== 'walk').map((r) => ({ id: r.id, started_at: r.started_at, splits: r.splits, speedStatus: r.speedStatus }))),
    fromServer,
    racesAttended: null,
  };
}

/**
 * IR-06 (independent review, owner message 2026-12-21-15): totals and personal bests over the FULL history from the
 * server (the history list stops at the newest 500), plus this account's runs still waiting on the phone that the
 * server does not have yet (never counted twice). Waiting runs have not passed the speed checks, so they never set a
 * personal best. Offline: null (the screen falls back to the runs on this phone).
 */
export async function loadStats(): Promise<RunStats | null> {
  const pending = unsyncedRuns();
  const res = await withTimeout<{ data: unknown; error: unknown }>(
    Promise.resolve(supabase.rpc('my_run_stats', { p_pending: pending.map((r) => r.id) })),
    LOAD_TIMEOUT_MS,
    { data: null, error: { message: 'timeout' } },
  );
  if (res.error) return null;
  const parsed = statsSchema.safeParse(res.data);
  if (!parsed.success) return null;
  return mergeStats(parsed.data, pending);
}
export function mergeStats(server: z.infer<typeof statsSchema>, pending: Pick<LocalRun, 'id' | 'distance_m' | 'moving_seconds' | 'activity_type'>[]): RunStats {
  const saved = new Set(server.on_server);
  const seen = new Set<string>();
  const extra = pending.filter((r) => !saved.has(r.id) && !seen.has(r.id) && (seen.add(r.id), true));
  const walks = extra.filter((r) => r.activity_type === 'walk').length;
  return {
    runs: server.runs + extra.length - walks,
    walks: server.walks + walks,
    distance_m: server.distance_m + extra.reduce((t, r) => t + r.distance_m, 0),
    moving_seconds: server.moving_seconds + extra.reduce((t, r) => t + r.moving_seconds, 0),
    pbs: server.pbs.map((p) => ({ km: p.km, seconds: p.seconds, runId: p.run_id, startedAt: p.started_at })),
    fromServer: true,
    racesAttended: server.races_attended,
  };
}

/** IR13-02: off this phone at once. `waiting`: the server still has to do it (no connection, or the run was just being uploaded);
 *  RunLime goes on asking, also after a restart. Rejects when the phone could not write the wish down: then nothing is deleted. */
export async function deleteRun(id: string): Promise<'deleted' | 'waiting'> {
  const owner = runOwner();
  if (!owner) throw new Error('No account');
  wishDeleted(id);
  await sendDeletions(owner);
  return isDeleted(owner, id) ? 'waiting' : 'deleted';
}

const linkSchema = z.object({ event_id: z.string(), name: z.string() }).nullable();
/** The race a run started now would count for (checked in, inside its window); null if none or offline. */
export async function raceToLink(): Promise<{ eventId: string; name: string } | null> {
  const { data, error } = await withTimeout<{ data: unknown; error: unknown }>(supabase.rpc('my_race_to_link'), LOAD_TIMEOUT_MS, { data: null, error: { message: 'timeout' } });
  if (error) return null;
  const parsed = linkSchema.safeParse(data ?? null);
  return parsed.success && parsed.data ? { eventId: parsed.data.event_id, name: parsed.data.name } : null;
}
