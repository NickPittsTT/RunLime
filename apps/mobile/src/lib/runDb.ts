import * as SQLite from 'expo-sqlite';
import type { TrackPoint } from '@runlime/shared/runs';

/**
 * Runs live on the phone first (owner: works offline and uploads later). One SQLite file:
 * - active_points: fixes of the run in progress, written by the background location task
 * - run_state: the run in progress (start time, pauses)
 * - runs: finished runs; `synced = 0` is the upload outbox
 * - meta: the account the phone's runs are read and saved for (IR-01); live links still to be closed (FA-05)
 *
 * IR-01 (independent review, owner message 2026-12-21-15): every finished run belongs to the account that recorded it
 * (`owner`). Reads, uploads and the history only ever see the signed-in account's runs. Signing out keeps that
 * account's runs that have not uploaded yet (they upload when it signs back in on this phone) and removes its uploaded
 * copies; another account never sees or uploads them. Deleting the account removes all of its runs.
 */
export interface LocalRun {
  id: string;
  started_at: string;
  ended_at: string;
  distance_m: number;
  moving_seconds: number;
  elapsed_seconds: number;
  avg_pace_sec_per_km: number | null;
  splits: number[];
  steps: number | null;
  calories_est: number | null;
  calories_basis: 'weight' | 'general' | null;
  route_polyline: string;
  /** Time of each route point in whole seconds from the start (same order as the route), for GPX <time> (review T3). */
  route_times_s?: number[] | null;
  /** IR-04: where a new line starts in the route (after a pause or a recording gap); null = one line (older runs). */
  route_breaks?: number[] | null;
  /** T-5: seconds without a position during the run; null = not known (older app versions). */
  missing_seconds?: number | null;
  point_count: number;
  /** null: let the server link it by time (older runs); NOT_LINKED: the runner switched "Link this run" off. */
  event_id: string | null;
  /** Slice 6.28: Run or Walk (chosen at Start, changeable on the summary). Older runs on the phone: absent = run. */
  activity_type?: 'run' | 'walk';
  synced: boolean;
  /** IR-02: the server refused this record (not a network problem). The reason; the queue skips it until Retry. */
  attention?: string | null;
  /** MR7-10: "Keep on phone only" was chosen for a refused run: never uploaded or counted as waiting; stays here. */
  phone_only?: boolean;
}

/** Stored in `event_id` when the runner switched "Link this run to [race]" off on Start (owner A5.2). */
export const NOT_LINKED = 'none';

let db: SQLite.SQLiteDatabase | null = null;
export function runDb(): SQLite.SQLiteDatabase {
  if (db) return db;
  db = SQLite.openDatabaseSync('runlime-runs.db');
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS active_points (t INTEGER PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL, acc REAL);
    CREATE TABLE IF NOT EXISTS run_state (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY, started_at TEXT NOT NULL, ended_at TEXT NOT NULL, distance_m INTEGER NOT NULL,
      moving_seconds INTEGER NOT NULL, elapsed_seconds INTEGER NOT NULL, avg_pace_sec_per_km INTEGER, splits TEXT NOT NULL,
      steps INTEGER, calories_est INTEGER, calories_basis TEXT, route_polyline TEXT NOT NULL, point_count INTEGER NOT NULL,
      event_id TEXT, synced INTEGER NOT NULL DEFAULT 0);
  `);
  // Columns added after the first APKs (CREATE TABLE IF NOT EXISTS doesn't add them to an existing table).
  const cols = new Set(db.getAllSync<{ name: string }>('PRAGMA table_info(runs)').map((c) => c.name));
  if (!cols.has('event_id')) db.execSync('ALTER TABLE runs ADD COLUMN event_id TEXT');
  if (!cols.has('route_times_s')) db.execSync('ALTER TABLE runs ADD COLUMN route_times_s TEXT');
  if (!cols.has('activity_type')) db.execSync("ALTER TABLE runs ADD COLUMN activity_type TEXT NOT NULL DEFAULT 'run'");
  if (!cols.has('owner')) db.execSync('ALTER TABLE runs ADD COLUMN owner TEXT');
  if (!cols.has('attention')) db.execSync('ALTER TABLE runs ADD COLUMN attention TEXT');
  if (!cols.has('route_breaks')) db.execSync('ALTER TABLE runs ADD COLUMN route_breaks TEXT');
  if (!cols.has('missing_seconds')) db.execSync('ALTER TABLE runs ADD COLUMN missing_seconds INTEGER');
  if (!cols.has('phone_only')) db.execSync('ALTER TABLE runs ADD COLUMN phone_only INTEGER NOT NULL DEFAULT 0');
  db.execSync('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  return db;
}

// ---------------------------------------------------------------- the account the runs belong to (IR-01)
let owner: string | null | undefined;
/** The signed-in account, or null. Stored too, so a background task started without the app sees the same account. */
export function setRunOwner(user: string | null) {
  const d = runDb();
  owner = user;
  if (user) {
    d.runSync('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', 'owner', user);
    // Runs saved by an app version before IR-01 had no owner; older versions wiped them at sign-out, so they belong
    // to the account signed in now.
    d.runSync('UPDATE runs SET owner = ? WHERE owner IS NULL', user);
  } else d.runSync("DELETE FROM meta WHERE k = 'owner'");
}
export function runOwner(): string | null {
  if (owner !== undefined) return owner;
  owner = runDb().getFirstSync<{ v: string }>("SELECT v FROM meta WHERE k = 'owner'")?.v ?? null;
  return owner;
}

export function appendPoints(points: TrackPoint[]) {
  const d = runDb();
  for (const p of points) d.runSync('INSERT OR IGNORE INTO active_points (t, lat, lng, acc) VALUES (?, ?, ?, ?)', p.t, p.lat, p.lng, p.acc);
}
export function activePoints(): TrackPoint[] {
  return runDb().getAllSync<TrackPoint>('SELECT t, lat, lng, acc FROM active_points ORDER BY t');
}
/** The newest point only: read every second for the map dot, so it must not load a long run. */
export function lastPoint(): TrackPoint | null {
  return runDb().getFirstSync<TrackPoint>('SELECT t, lat, lng, acc FROM active_points ORDER BY t DESC LIMIT 1') ?? null;
}
export function getState<T>(k: string): T | null {
  const row = runDb().getFirstSync<{ v: string }>('SELECT v FROM run_state WHERE k = ?', k);
  return row ? (JSON.parse(row.v) as T) : null;
}
export function setState(k: string, v: unknown) {
  runDb().runSync('INSERT OR REPLACE INTO run_state (k, v) VALUES (?, ?)', k, JSON.stringify(v));
}
/** Facts that must outlive the run: `clearActive` empties run_state at the end of every run (FA-05). */
export function getKept<T>(k: string): T | null {
  const row = runDb().getFirstSync<{ v: string }>('SELECT v FROM meta WHERE k = ?', `kept.${k}`);
  return row ? (JSON.parse(row.v) as T) : null;
}
export function setKept(k: string, v: unknown) {
  if (v === null) runDb().runSync('DELETE FROM meta WHERE k = ?', `kept.${k}`);
  else runDb().runSync('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', `kept.${k}`, JSON.stringify(v));
}
export function clearActive() {
  runDb().execSync('DELETE FROM active_points; DELETE FROM run_state;');
}

type Row = Omit<LocalRun, 'phone_only' | 'splits' | 'synced' | 'route_times_s' | 'route_breaks' | 'activity_type'> & { splits: string; synced: number; phone_only?: number; route_times_s: string | null; route_breaks?: string | null; activity_type?: string | null; owner?: string | null };
const toRun = ({ owner: _o, ...r }: Row): LocalRun => ({
  ...r,
  attention: r.attention ?? null,
  activity_type: r.activity_type === 'walk' ? 'walk' : 'run',
  splits: JSON.parse(r.splits) as number[],
  route_times_s: r.route_times_s ? (JSON.parse(r.route_times_s) as number[]) : null,
  route_breaks: r.route_breaks ? (JSON.parse(r.route_breaks) as number[]) : null,
  synced: r.synced === 1,
  phone_only: r.phone_only === 1,
});

/** `belongsTo`: the account that recorded it, when that is known (MR7-15); otherwise the signed-in one. */
export function saveRun(r: Omit<LocalRun, 'synced' | 'attention' | 'phone_only'>, belongsTo: string | null = runOwner()) {
  runDb().runSync(
    'INSERT OR REPLACE INTO runs (id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits, steps, calories_est, calories_basis, route_polyline, route_times_s, route_breaks, missing_seconds, point_count, event_id, activity_type, owner, synced) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
    r.id, r.started_at, r.ended_at, r.distance_m, r.moving_seconds, r.elapsed_seconds, r.avg_pace_sec_per_km, JSON.stringify(r.splits), r.steps, r.calories_est, r.calories_basis, r.route_polyline, r.route_times_s ? JSON.stringify(r.route_times_s) : null, r.route_breaks?.length ? JSON.stringify(r.route_breaks) : null, r.missing_seconds ?? null, r.point_count, r.event_id, r.activity_type ?? 'run', belongsTo,
  );
}
/** The signed-in account's runs on this phone (none when signed out). */
export function localRuns(): LocalRun[] {
  const u = runOwner();
  return u ? runDb().getAllSync<Row>('SELECT * FROM runs WHERE owner = ? ORDER BY started_at DESC', u).map(toRun) : [];
}
/** The signed-in account's runs not yet on the server, oldest first (those needing attention included). */
export function unsyncedRuns(): LocalRun[] {
  const u = runOwner();
  return u ? runDb().getAllSync<Row>('SELECT * FROM runs WHERE synced = 0 AND owner = ? ORDER BY started_at', u).map(toRun) : [];
}
export function markSynced(id: string) {
  runDb().runSync('UPDATE runs SET synced = 1, attention = NULL, phone_only = 0 WHERE id = ?', id);
}
/** IR-02: the server refused this run (reason shown on its page), or null to try it again. */
export function markAttention(id: string, reason: string | null) {
  runDb().runSync('UPDATE runs SET attention = ? WHERE id = ?', reason === null ? null : reason.slice(0, 300), id);
}
/** MR7-10: keep a refused run on this phone only (no more reminders), or null the choice to try uploading again. */
export function markPhoneOnly(id: string, on: boolean) {
  runDb().runSync('UPDATE runs SET phone_only = ? WHERE id = ? AND synced = 0', on ? 1 : 0, id);
}
export function deleteLocalRun(id: string) {
  runDb().runSync('DELETE FROM runs WHERE id = ?', id);
}
// ---------------------------------------------------------------- deleted runs (IR13-02)
/** Runs that the person deleted and that the server may still have, or get from an upload already sent: run id → account. */
const DELETED = 'deletedRuns';
/** When a run was last sent whose upload got no answer: run id → time. The server may save it a little later. */
const SENT = 'sentRuns';
const unwritten = new Map<string, number>();
/** After this long nothing of an upload can still arrive: the phone gives up after 30 s and the server ends its own work sooner. */
export const SETTLED_MS = 120_000;
type Ids<T> = Record<string, T>;
const ids = <T>(k: string) => getKept<Ids<T>>(k) ?? {};
const setId = <T>(k: string, id: string, v: T | undefined) => {
  const { [id]: _, ...rest } = ids<T>(k);
  const next = v === undefined ? rest : { ...rest, [id]: v };
  setKept(k, Object.keys(next).length ? next : null);
};
/** The wish is written down first: a phone that can't keep it has not deleted anything. */
export function wishDeleted(id: string) {
  setId(DELETED, id, runOwner() ?? undefined);
  deleteLocalRun(id);
}
export const deletionsOf = (user: string) => Object.entries(ids<string>(DELETED)).filter(([, u]) => u === user).map(([id]) => id);
export const deletionDone = (id: string) => setId(DELETED, id, undefined);
/** Written before a run is sent. The function it returns is for the server's answer: this upload is over. */
export function uploadSent(id: string): () => void {
  const before = ids<number>(SENT)[id];
  const mine = Date.now();
  try {
    setId(SENT, id, mine);
  } catch {
    // A full phone still uploads (that is what makes room). Until RunLime closes, this is remembered here.
    unwritten.set(id, mine);
    return () => { if (unwritten.get(id) === mine) unwritten.delete(id); };
  }
  return () => { if (ids<number>(SENT)[id] === mine) setId(SENT, id, before); };
}
/** Can no upload of this run arrive any more? */
export function uploadsSettled(id: string, now = Date.now()): boolean {
  if (now - (unwritten.get(id) ?? 0) < SETTLED_MS) return false;
  const at = ids<number>(SENT)[id];
  if (at === undefined) return true;
  if (now - at >= SETTLED_MS) {
    setId(SENT, id, undefined);
    return true;
  }
  if (at > now) setId(SENT, id, now); // the phone's clock was set back
  return false;
}
/** Is this finished run on the phone, or deleted? Then it is not saved once more. */
export const runKnown = (id: string) => id in ids<string>(DELETED) || !!runDb().getFirstSync('SELECT 1 FROM runs WHERE id = ?', id);

/** IR13-03: recordings that ended with a sign-out and could not be saved, put aside to make room for the next account's run. */
export interface LeftRecording { active: { id: string; owner?: string | null }; points: TrackPoint[] }
export const leftRecordings = () => getKept<LeftRecording[]>('leftRecordings') ?? [];
export const setLeftRecordings = (list: LeftRecording[]) => setKept('leftRecordings', list.length ? list : null);

/** IR-01 sign-out: keep this account's runs that have not uploaded; remove its uploaded copies and what is left of the run in
 *  progress. IR13-03: a recording still here could not be saved, so it stays, for its own account (lib/tracker). Other accounts'
 *  waiting runs are untouched. */
export function signOutRuns() {
  const u = runOwner();
  const d = runDb();
  if (u) d.runSync('DELETE FROM runs WHERE owner = ? AND synced = 1', u);
  d.execSync(getState('active') ? "DELETE FROM run_state WHERE k <> 'active';" : 'DELETE FROM active_points; DELETE FROM run_state;');
  setRunOwner(null);
}
/** Account deletion: every run of that account goes, uploaded or not (other accounts' waiting runs and recordings stay). */
export function wipeAccountRuns(user: string) {
  const d = runDb();
  d.runSync('DELETE FROM runs WHERE owner = ? OR owner IS NULL', user);
  for (const id of deletionsOf(user)) deletionDone(id); // they went with the account
  setLeftRecordings(leftRecordings().filter((x) => x.active.owner !== user));
  const recordedBy = getState<LeftRecording['active']>('active')?.owner;
  if (!recordedBy || recordedBy === user) clearActive();
}
