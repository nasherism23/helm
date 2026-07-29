/**
 * Local persistence — the whole free tier runs on this. Callers see a
 * typed API (`db.profile.get()`, `db.degrees.markDone(id)`) and never
 * touch SQL. See `types.ts` for the domain shapes and `repos.ts` for
 * the mapping layer.
 *
 * The database is opened lazily on first call, migrated to the latest
 * schema version via `PRAGMA user_version`, and cached for the process
 * lifetime. Hot reloads reuse the same DB file — user data survives
 * iteration.
 */

import * as SQLite from 'expo-sqlite';

import { LATEST_VERSION, MIGRATIONS } from './migrations';
import {
  degreesRepo,
  exportSnapshot,
  waypointsRepo,
  logEntriesRepo,
  northStarRepo,
  profileRepo,
  resetAll,
} from './repos';
import type { ExportSnapshot } from './types';

export type Db = {
  profile: ReturnType<typeof profileRepo>;
  northStar: ReturnType<typeof northStarRepo>;
  waypoints: ReturnType<typeof waypointsRepo>;
  degrees: ReturnType<typeof degreesRepo>;
  logEntries: ReturnType<typeof logEntriesRepo>;
  exportAll: () => Promise<ExportSnapshot>;
  deleteAll: () => Promise<void>;
};

const DB_NAME = 'helm.db';
let cached: Db | null = null;

export async function openDb(): Promise<Db> {
  if (cached) return cached;

  const raw = await SQLite.openDatabaseAsync(DB_NAME);
  await raw.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await runMigrations(raw);

  const db: Db = {
    profile: profileRepo(raw),
    northStar: northStarRepo(raw),
    waypoints: waypointsRepo(raw),
    degrees: degreesRepo(raw),
    logEntries: logEntriesRepo(raw),
    exportAll: () => exportSnapshot(raw),
    deleteAll: async () => {
      await resetAll(raw);
    },
  };
  cached = db;
  return db;
}

async function runMigrations(raw: SQLite.SQLiteDatabase): Promise<void> {
  const row = await raw.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion >= LATEST_VERSION) return;

  for (const m of MIGRATIONS) {
    if (m.version <= currentVersion) continue;
    await raw.withTransactionAsync(async () => {
      await raw.execAsync(m.sql);
    });
    // PRAGMA user_version does not accept parameter binding; the value
    // is a migration constant, not user input, so interpolation is safe.
    await raw.execAsync(`PRAGMA user_version = ${m.version}`);
  }
}

/**
 * Test-only: drop the cached handle so the next `openDb()` re-opens.
 * Not for production use.
 */
export function __resetDbCacheForTests(): void {
  cached = null;
}
