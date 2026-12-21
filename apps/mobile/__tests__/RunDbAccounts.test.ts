/**
 * IR-01 (independent review, owner message 2026-12-21-15): runs not yet uploaded are never deleted at sign-out. They
 * stay on the phone for the account that recorded them, are never shown to or uploaded by another account, and upload
 * when that account signs back in. Account deletion removes all of that account's runs.
 *
 * expo-sqlite is native, so these tests run the real runDb SQL against Node's own SQLite (same SQL dialect).
 */
jest.mock('expo-sqlite', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite');
  return {
    openDatabaseSync: () => {
      const d = new DatabaseSync(':memory:');
      return {
        execSync: (sql: string) => d.exec(sql),
        runSync: (sql: string, ...args: unknown[]) => d.prepare(sql).run(...args),
        getAllSync: (sql: string, ...args: unknown[]) => d.prepare(sql).all(...args).map((r: object) => ({ ...r })),
        getFirstSync: (sql: string, ...args: unknown[]) => {
          const r = d.prepare(sql).get(...args);
          return r ? { ...r } : null;
        },
      };
    },
  };
});

// eslint-disable-next-line import/first
import { localRuns, markAttention, markPhoneOnly, markSynced, runDb, runOwner, saveRun, setRunOwner, signOutRuns, unsyncedRuns, wipeAccountRuns, setState, appendPoints, activePoints } from '../src/lib/runDb';

const run = (id: string, started: string) => ({
  id, started_at: started, ended_at: started, distance_m: 5000, moving_seconds: 1500, elapsed_seconds: 1500,
  avg_pace_sec_per_km: 300, splits: [300], steps: null, calories_est: null, calories_basis: null, route_polyline: '',
  route_times_s: null, point_count: 2, event_id: null, activity_type: 'run' as const,
});

beforeEach(() => {
  runDb().execSync('DELETE FROM runs; DELETE FROM meta; DELETE FROM active_points; DELETE FROM run_state;');
  setRunOwner(null);
});

describe('IR-01: sign-out keeps pending runs for that account only', () => {
  test('sign-out keeps the waiting run, removes the uploaded copy; nothing is visible while signed out', () => {
    setRunOwner('A');
    saveRun(run('a1', '2026-12-01T06:00:00Z'));
    saveRun(run('a2', '2026-12-02T06:00:00Z'));
    markSynced('a1');
    setState('startedAt', 1);
    appendPoints([{ t: 1, lat: 10, lng: -61, acc: 3 }]);
    signOutRuns();
    expect(runOwner()).toBeNull();
    expect(localRuns()).toEqual([]);
    expect(unsyncedRuns()).toEqual([]);
    expect(activePoints()).toEqual([]);
    const rows = runDb().getAllSync<{ id: string; owner: string; synced: number }>('SELECT id, owner, synced FROM runs');
    expect(rows).toEqual([{ id: 'a2', owner: 'A', synced: 0 }]);
  });

  test('account B on the same phone never sees or uploads A’s waiting run; B’s own runs are B’s', () => {
    setRunOwner('A');
    saveRun(run('a1', '2026-12-01T06:00:00Z'));
    signOutRuns();
    setRunOwner('B');
    expect(localRuns()).toEqual([]);
    expect(unsyncedRuns()).toEqual([]);
    saveRun(run('b1', '2026-12-03T06:00:00Z'));
    expect(unsyncedRuns().map((r) => r.id)).toEqual(['b1']);
    signOutRuns();
    setRunOwner('A');
    expect(unsyncedRuns().map((r) => r.id)).toEqual(['a1']);
    expect(localRuns().map((r) => r.id)).toEqual(['a1']);
  });

  test('MR7-15: a run saved while B is signed in, but recorded by A, is A’s only', () => {
    setRunOwner('B');
    saveRun(run('a1', '2026-12-01T06:00:00Z'), 'A');
    expect(unsyncedRuns()).toEqual([]);
    setRunOwner('A');
    expect(unsyncedRuns().map((r) => r.id)).toEqual(['a1']);
  });

  test('back on A after an app restart: the owner is read from storage, A’s run is there to upload once', () => {
    setRunOwner('A');
    saveRun(run('a1', '2026-12-01T06:00:00Z'));
    // A background task started without the app reads the stored account.
    expect(runDb().getFirstSync<{ v: string }>("SELECT v FROM meta WHERE k = 'owner'")?.v).toBe('A');
    expect(unsyncedRuns()).toHaveLength(1);
    markSynced('a1');
    expect(unsyncedRuns()).toHaveLength(0);
  });

  test('runs saved before IR-01 (no owner) belong to the account signed in now, not to a later account', () => {
    runDb().runSync("INSERT INTO runs (id, started_at, ended_at, distance_m, moving_seconds, elapsed_seconds, splits, route_polyline, point_count, synced) VALUES ('old', '2026-11-01T06:00:00Z', '2026-11-01T06:30:00Z', 3000, 900, 900, '[]', '', 0, 0)");
    setRunOwner('A');
    expect(unsyncedRuns().map((r) => r.id)).toEqual(['old']);
    signOutRuns();
    setRunOwner('B');
    expect(unsyncedRuns()).toEqual([]);
  });

  test('deleting account A removes all of A’s runs (uploaded or not) and leaves B’s waiting run', () => {
    setRunOwner('B');
    saveRun(run('b1', '2026-12-03T06:00:00Z'));
    signOutRuns();
    setRunOwner('A');
    saveRun(run('a1', '2026-12-01T06:00:00Z'));
    saveRun(run('a2', '2026-12-02T06:00:00Z'));
    markSynced('a2');
    wipeAccountRuns('A');
    const rows = runDb().getAllSync<{ id: string }>('SELECT id FROM runs');
    expect(rows.map((r) => r.id)).toEqual(['b1']);
  });
});

describe('IR-04: route breaks are kept with the run on the phone', () => {
  test('saved and read back; older runs without them read as one line (null)', () => {
    setRunOwner('A');
    saveRun({ ...run('a1', '2026-12-01T06:00:00Z'), point_count: 4, route_breaks: [2] });
    saveRun(run('a2', '2026-12-02T06:00:00Z'));
    const byId = Object.fromEntries(localRuns().map((r) => [r.id, r]));
    expect(byId.a1?.route_breaks).toEqual([2]);
    expect(byId.a2?.route_breaks).toBeNull();
  });
});

describe('MR7-10: a refused run kept on this phone only', () => {
  test('stays through sign-out for its own account, and is never shown to another', () => {
    setRunOwner('A');
    saveRun(run('a1', '2026-12-01T06:00:00Z'));
    markAttention('a1', 'Run duration is not valid');
    markPhoneOnly('a1', true);
    signOutRuns();
    setRunOwner('B');
    expect(localRuns()).toEqual([]);
    setRunOwner('A');
    expect(localRuns()).toMatchObject([{ id: 'a1', phone_only: true, synced: false }]);
    markPhoneOnly('a1', false);
    expect(localRuns()[0]!.phone_only).toBe(false);
  });
});
