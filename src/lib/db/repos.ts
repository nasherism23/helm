/**
 * Typed repositories over the raw SQLite handle. Screens compose these
 * as `db.profile.get()` etc.; nothing above this file constructs SQL.
 *
 * Row shape → domain mapping happens here at the boundary. Dates are
 * ISO strings on disk (SQLite has no native date type) and `Date`
 * objects to the caller; booleans are 0/1 on disk and `boolean` above.
 */

import type * as SQLite from 'expo-sqlite';

import { formatIsoDate, parseIsoDate, parseIsoTimestamp, toIsoTimestamp } from './datetime';
import type { Degree, ExportSnapshot, Kid, LogEntry, NorthStar, Profile, Waypoint } from './types';

type ProfileRow = {
  id: number;
  birthdate: string;
  life_expectancy: number;
  kids_json: string;
  daily_prompt_time: string;
  has_kids: number | null;
  created_at: string;
};

type NorthStarRow = {
  id: number;
  text: string;
  created_at: string;
  revised_at: string;
};

type WaypointRow = {
  id: number;
  north_star_id: number;
  label: string;
  detail: string | null;
  sort: number;
  active: number;
  reached_at: string | null;
};

type DegreeRow = {
  id: number;
  waypoint_id: number | null;
  action: string;
  source: 'manual' | 'ai';
  assigned_date: string;
  completed_at: string | null;
};

type LogEntryRow = {
  id: number;
  entry: string;
  degree_id: number | null;
  created_at: string;
};

const mapProfile = (row: ProfileRow): Profile => ({
  birthdate: parseIsoDate(row.birthdate),
  lifeExpectancy: row.life_expectancy,
  kids: parseKids(row.kids_json),
  dailyPromptTime: row.daily_prompt_time,
  hasKids: row.has_kids === null ? null : row.has_kids !== 0,
  createdAt: parseIsoTimestamp(row.created_at),
});

const parseKids = (json: string): Kid[] => {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (k): k is { label: string; birthdate: string } =>
          typeof k === 'object' &&
          k !== null &&
          typeof (k as { label?: unknown }).label === 'string' &&
          typeof (k as { birthdate?: unknown }).birthdate === 'string',
      )
      .map((k) => ({ label: k.label, birthdate: parseIsoDate(k.birthdate) }));
  } catch {
    return [];
  }
};

const serializeKids = (kids: Kid[]): string =>
  JSON.stringify(kids.map((k) => ({ label: k.label, birthdate: formatIsoDate(k.birthdate) })));

const mapNorthStar = (row: NorthStarRow): NorthStar => ({
  id: row.id,
  text: row.text,
  createdAt: parseIsoTimestamp(row.created_at),
  revisedAt: parseIsoTimestamp(row.revised_at),
});

const mapWaypoint = (row: WaypointRow): Waypoint => ({
  id: row.id,
  northStarId: row.north_star_id,
  label: row.label,
  detail: row.detail,
  sort: row.sort,
  active: row.active === 1,
  reachedAt: row.reached_at ? parseIsoTimestamp(row.reached_at) : null,
});

const mapDegree = (row: DegreeRow): Degree => ({
  id: row.id,
  waypointId: row.waypoint_id,
  action: row.action,
  source: row.source,
  assignedDate: row.assigned_date,
  completedAt: row.completed_at ? parseIsoTimestamp(row.completed_at) : null,
});

const mapLogEntry = (row: LogEntryRow): LogEntry => ({
  id: row.id,
  entry: row.entry,
  degreeId: row.degree_id,
  createdAt: parseIsoTimestamp(row.created_at),
});

export function profileRepo(raw: SQLite.SQLiteDatabase) {
  return {
    async exists(): Promise<boolean> {
      const row = await raw.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM profile');
      return (row?.n ?? 0) > 0;
    },
    async get(): Promise<Profile | null> {
      const row = await raw.getFirstAsync<ProfileRow>('SELECT * FROM profile WHERE id = 1');
      return row ? mapProfile(row) : null;
    },
    async upsert(input: {
      birthdate: Date;
      lifeExpectancy: number;
      kids?: Kid[];
      dailyPromptTime?: string;
      /**
       * Undefined means "leave whatever is already on disk" — so an
       * intermediate screen like `kids.tsx` can upsert without having
       * to remember the has-kids answer picked one screen earlier.
       * `null` explicitly clears it; `true`/`false` set it.
       */
      hasKids?: boolean | null;
    }): Promise<void> {
      const existing = await raw.getFirstAsync<{
        created_at: string;
        has_kids: number | null;
      }>('SELECT created_at, has_kids FROM profile WHERE id = 1');
      const createdAt = existing ? existing.created_at : toIsoTimestamp(new Date());
      const hasKidsValue =
        input.hasKids === undefined
          ? (existing?.has_kids ?? null)
          : input.hasKids === null
            ? null
            : input.hasKids
              ? 1
              : 0;
      await raw.runAsync(
        `INSERT INTO profile (id, birthdate, life_expectancy, kids_json, daily_prompt_time, has_kids, created_at)
         VALUES (1, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           birthdate = excluded.birthdate,
           life_expectancy = excluded.life_expectancy,
           kids_json = excluded.kids_json,
           daily_prompt_time = excluded.daily_prompt_time,
           has_kids = excluded.has_kids`,
        formatIsoDate(input.birthdate),
        input.lifeExpectancy,
        serializeKids(input.kids ?? []),
        input.dailyPromptTime ?? '06:00',
        hasKidsValue,
        createdAt,
      );
    },
  };
}

export function northStarRepo(raw: SQLite.SQLiteDatabase) {
  return {
    async getActive(): Promise<NorthStar | null> {
      const row = await raw.getFirstAsync<NorthStarRow>(
        'SELECT * FROM north_stars ORDER BY revised_at DESC LIMIT 1',
      );
      return row ? mapNorthStar(row) : null;
    },
    async set(text: string): Promise<NorthStar> {
      const now = toIsoTimestamp(new Date());
      const existing = await raw.getFirstAsync<NorthStarRow>(
        'SELECT * FROM north_stars ORDER BY revised_at DESC LIMIT 1',
      );
      if (existing) {
        await raw.runAsync(
          'UPDATE north_stars SET text = ?, revised_at = ? WHERE id = ?',
          text,
          now,
          existing.id,
        );
        const updated = await raw.getFirstAsync<NorthStarRow>(
          'SELECT * FROM north_stars WHERE id = ?',
          existing.id,
        );
        if (!updated) throw new Error('north_star vanished mid-set');
        return mapNorthStar(updated);
      }
      const result = await raw.runAsync(
        'INSERT INTO north_stars (text, created_at, revised_at) VALUES (?, ?, ?)',
        text,
        now,
        now,
      );
      return {
        id: result.lastInsertRowId,
        text,
        createdAt: parseIsoTimestamp(now),
        revisedAt: parseIsoTimestamp(now),
      };
    },
  };
}

export function waypointsRepo(raw: SQLite.SQLiteDatabase) {
  return {
    async list(opts: { activeOnly?: boolean } = {}): Promise<Waypoint[]> {
      const where = opts.activeOnly ? 'WHERE active = 1' : '';
      const rows = await raw.getAllAsync<WaypointRow>(
        `SELECT * FROM waypoints ${where} ORDER BY sort ASC, id ASC`,
      );
      return rows.map(mapWaypoint);
    },
    async create(input: {
      northStarId: number;
      label: string;
      detail?: string;
    }): Promise<Waypoint> {
      const nextSort = await raw.getFirstAsync<{ n: number }>(
        'SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM waypoints WHERE north_star_id = ?',
        input.northStarId,
      );
      const result = await raw.runAsync(
        'INSERT INTO waypoints (north_star_id, label, detail, sort, active) VALUES (?, ?, ?, ?, 1)',
        input.northStarId,
        input.label,
        input.detail ?? null,
        nextSort?.n ?? 0,
      );
      return {
        id: result.lastInsertRowId,
        northStarId: input.northStarId,
        label: input.label,
        detail: input.detail ?? null,
        sort: nextSort?.n ?? 0,
        active: true,
        reachedAt: null,
      };
    },
    async setReachedAt(id: number, reachedAt: Date | null): Promise<void> {
      // Voyage enforces contiguous reachedness (marking N also marks
      // 1..N-1; un-marking N un-marks N+1..last). The repo doesn't
      // enforce that — it just writes what the caller asks. The screen
      // orchestrates the cascade.
      const value = reachedAt ? toIsoTimestamp(reachedAt) : null;
      await raw.runAsync('UPDATE waypoints SET reached_at = ? WHERE id = ?', value, id);
    },
    async update(
      id: number,
      patch: { label?: string; detail?: string | null; active?: boolean },
    ): Promise<void> {
      const sets: string[] = [];
      const args: (string | number | null)[] = [];
      if (patch.label !== undefined) {
        sets.push('label = ?');
        args.push(patch.label);
      }
      if (patch.detail !== undefined) {
        sets.push('detail = ?');
        args.push(patch.detail);
      }
      if (patch.active !== undefined) {
        sets.push('active = ?');
        args.push(patch.active ? 1 : 0);
      }
      if (sets.length === 0) return;
      args.push(id);
      await raw.runAsync(`UPDATE waypoints SET ${sets.join(', ')} WHERE id = ?`, ...args);
    },
    async remove(id: number): Promise<void> {
      await raw.runAsync('DELETE FROM waypoints WHERE id = ?', id);
    },
  };
}

export function degreesRepo(raw: SQLite.SQLiteDatabase) {
  return {
    async getForDate(date: string): Promise<Degree | null> {
      const row = await raw.getFirstAsync<DegreeRow>(
        'SELECT * FROM degrees WHERE assigned_date = ? LIMIT 1',
        date,
      );
      return row ? mapDegree(row) : null;
    },
    async setForDate(input: {
      assignedDate: string;
      action: string;
      waypointId?: number | null;
      source: 'manual' | 'ai';
    }): Promise<Degree> {
      const existing = await raw.getFirstAsync<DegreeRow>(
        'SELECT * FROM degrees WHERE assigned_date = ?',
        input.assignedDate,
      );
      if (existing) {
        await raw.runAsync(
          'UPDATE degrees SET action = ?, waypoint_id = ?, source = ? WHERE id = ?',
          input.action,
          input.waypointId ?? null,
          input.source,
          existing.id,
        );
        const updated = await raw.getFirstAsync<DegreeRow>(
          'SELECT * FROM degrees WHERE id = ?',
          existing.id,
        );
        if (!updated) throw new Error('degree vanished mid-set');
        return mapDegree(updated);
      }
      const result = await raw.runAsync(
        `INSERT INTO degrees (waypoint_id, action, source, assigned_date, completed_at)
         VALUES (?, ?, ?, ?, NULL)`,
        input.waypointId ?? null,
        input.action,
        input.source,
        input.assignedDate,
      );
      return {
        id: result.lastInsertRowId,
        waypointId: input.waypointId ?? null,
        action: input.action,
        source: input.source,
        assignedDate: input.assignedDate,
        completedAt: null,
      };
    },
    async markDone(id: number, when: Date = new Date()): Promise<void> {
      await raw.runAsync(
        'UPDATE degrees SET completed_at = ? WHERE id = ? AND completed_at IS NULL',
        toIsoTimestamp(when),
        id,
      );
    },
    async listByWaypoint(waypointId: number): Promise<Degree[]> {
      const rows = await raw.getAllAsync<DegreeRow>(
        'SELECT * FROM degrees WHERE waypoint_id = ? AND completed_at IS NOT NULL ORDER BY completed_at ASC',
        waypointId,
      );
      return rows.map(mapDegree);
    },
    /** Most recent N assigned dates with completion state, newest first. */
    async recent(limit: number): Promise<Degree[]> {
      const rows = await raw.getAllAsync<DegreeRow>(
        'SELECT * FROM degrees ORDER BY assigned_date DESC LIMIT ?',
        limit,
      );
      return rows.map(mapDegree);
    },
  };
}

export function logEntriesRepo(raw: SQLite.SQLiteDatabase) {
  return {
    async list(opts: { limit?: number } = {}): Promise<LogEntry[]> {
      const limitClause = opts.limit ? 'LIMIT ?' : '';
      const args = opts.limit ? [opts.limit] : [];
      const rows = await raw.getAllAsync<LogEntryRow>(
        `SELECT * FROM log_entries ORDER BY created_at DESC ${limitClause}`,
        ...args,
      );
      return rows.map(mapLogEntry);
    },
    async append(input: { entry: string; degreeId?: number | null }): Promise<LogEntry> {
      const now = toIsoTimestamp(new Date());
      const result = await raw.runAsync(
        'INSERT INTO log_entries (entry, degree_id, created_at) VALUES (?, ?, ?)',
        input.entry,
        input.degreeId ?? null,
        now,
      );
      return {
        id: result.lastInsertRowId,
        entry: input.entry,
        degreeId: input.degreeId ?? null,
        createdAt: parseIsoTimestamp(now),
      };
    },
  };
}

const TABLES_TO_RESET = ['log_entries', 'degrees', 'waypoints', 'north_stars', 'profile'];

export async function resetAll(raw: SQLite.SQLiteDatabase): Promise<void> {
  await raw.withTransactionAsync(async () => {
    for (const t of TABLES_TO_RESET) {
      // Table names are internal constants, not user input; safe to
      // interpolate. SQLite does not bind identifiers.
      await raw.execAsync(`DELETE FROM ${t}`);
    }
  });
}

export async function exportSnapshot(raw: SQLite.SQLiteDatabase): Promise<ExportSnapshot> {
  const version = await raw.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const profileRow = await raw.getFirstAsync<ProfileRow>('SELECT * FROM profile WHERE id = 1');
  const nsRows = await raw.getAllAsync<NorthStarRow>('SELECT * FROM north_stars');
  const waypointRows = await raw.getAllAsync<WaypointRow>('SELECT * FROM waypoints');
  const degreeRows = await raw.getAllAsync<DegreeRow>('SELECT * FROM degrees');
  const logRows = await raw.getAllAsync<LogEntryRow>('SELECT * FROM log_entries');
  return {
    schemaVersion: version?.user_version ?? 0,
    exportedAt: toIsoTimestamp(new Date()),
    profile: profileRow ? mapProfile(profileRow) : null,
    northStars: nsRows.map(mapNorthStar),
    waypoints: waypointRows.map(mapWaypoint),
    degrees: degreeRows.map(mapDegree),
    logEntries: logRows.map(mapLogEntry),
  };
}
