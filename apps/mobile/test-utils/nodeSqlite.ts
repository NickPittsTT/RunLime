/** expo-sqlite is native: the real SQL of runDb runs against Node's own SQLite. `phone.full`: writes fail as on a full phone. */
export const phone = { full: null as RegExp | null };
const writes = (sql: string) => {
  if (phone.full?.test(sql)) throw new Error('database or disk is full');
};
export function openDatabaseSync() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite');
  const d = new DatabaseSync(':memory:');
  return {
    execSync: (sql: string) => { writes(sql); d.exec(sql); },
    runSync: (sql: string, ...args: unknown[]) => { writes(sql); return d.prepare(sql).run(...args); },
    getAllSync: (sql: string, ...args: unknown[]) => d.prepare(sql).all(...args).map((r: object) => ({ ...r })),
    getFirstSync: (sql: string, ...args: unknown[]) => {
      const r = d.prepare(sql).get(...args);
      return r ? { ...r } : null;
    },
  };
}
