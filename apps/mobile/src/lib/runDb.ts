import * as SQLite from 'expo-sqlite';
import type { TrackPoint } from '@runlime/shared/runs';

/**
 * Runs live on the phone first (owner: works offline and uploads later). One SQLite file:
 * - active_points: fixes of the run in progress, written by the background location task
 * - run_state: the run in progress (start time, pauses)
 * - runs: finished runs; `synced = 0` is the upload outbox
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
  point_count: number;
  /** null: let the server link it by time (older runs); NOT_LINKED: the runner switched "Link this run" off. */
  event_id: string | null;
  /** Slice 6.28: Run or Walk (chosen at Start, changeable on the summary). Older runs on the phone: absent = run. */
  activity_type?: 'run' | 'walk';
  synced: boolean;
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
  return db;
}

export function appendPoints(points: TrackPoint[]) {
  const d = runDb();
  for (const p of points) d.runSync('INSERT OR IGNORE INTO active_points (t, lat, lng, acc) VALUES (?, ?, ?, ?)', p.t, p.lat, p.lng, p.acc);
}
export function activePoints(): TrackPoint[] {
  return runDb().getAllSync<TrackPoint>('SELECT t, lat, lng, acc FROM active_points ORDER BY t');
}
export function getState<T>(k: string): T | null {
  const row = runDb().getFirstSync<{ v: string }>('SELECT v FROM run_state WHERE k = ?', k);
  return row ? (JSON.parse(row.v) as T) : null;
}
export function setState(k: string, v: unknown) {
  runDb().runSync('INSERT OR REPLACE INTO run_state (k, v) VALUES (?, ?)', k, JSON.stringify(v));
}
export function clearActive() {
  runDb().execSync('DELETE FROM active_points; DELETE FROM run_state;');
}

type Row = Omit<LocalRun, 'splits' | 'synced' | 'route_times_s' | 'activity_type'> & { splits: string; synced: number; route_times_s: string | null; activity_type?: string | null };
const toRun = (r: Row): LocalRun => ({
  ...r,
  activity_type: r.activity_type === 'walk' ? 'walk' : 'run',
  splits: JSON.parse(r.splits) as number[],
  route_times_s: r.route_times_s ? (JSON.parse(r.route_times_s) as number[]) : null,
  synced: r.synced === 1,
});

export function saveRun(r: Omit<LocalRun, 'synced'>) {
  runDb().runSync(
    'INSERT OR REPLACE INTO runs (id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, avg_pace_sec_per_km, splits, steps, calories_est, calories_basis, route_polyline, route_times_s, point_count, event_id, activity_type, synced) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
    r.id, r.started_at, r.ended_at, r.distance_m, r.moving_seconds, r.elapsed_seconds, r.avg_pace_sec_per_km, JSON.stringify(r.splits), r.steps, r.calories_est, r.calories_basis, r.route_polyline, r.route_times_s ? JSON.stringify(r.route_times_s) : null, r.point_count, r.event_id, r.activity_type ?? 'run',
  );
}
export function localRuns(): LocalRun[] {
  return runDb().getAllSync<Row>('SELECT * FROM runs ORDER BY started_at DESC').map(toRun);
}
export function unsyncedRuns(): LocalRun[] {
  return runDb().getAllSync<Row>('SELECT * FROM runs WHERE synced = 0 ORDER BY started_at').map(toRun);
}
export function markSynced(id: string) {
  runDb().runSync('UPDATE runs SET synced = 1 WHERE id = ?', id);
}
export function deleteLocalRun(id: string) {
  runDb().runSync('DELETE FROM runs WHERE id = ?', id);
}
/** Signing out or deleting the account: runs on this phone belong to that account. */
export function wipeLocalRuns() {
  runDb().execSync('DELETE FROM runs; DELETE FROM active_points; DELETE FROM run_state;');
}
