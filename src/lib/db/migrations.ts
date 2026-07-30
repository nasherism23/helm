/**
 * Schema migrations, versioned via SQLite's `PRAGMA user_version`.
 *
 * Rules for this file:
 *  1. Every migration appends to the array — old versions are never
 *     mutated. The runner applies missing versions in order.
 *  2. Migrations must be idempotent under themselves (safe to re-run
 *     the ones for the version the DB is already at) and must not
 *     touch user data outside their own scope.
 *  3. A migration's `sql` is executed as one transaction. If it fails
 *     the whole transaction rolls back; user data is not left half
 *     migrated.
 */

export type Migration = {
  version: number;
  sql: string;
};

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS profile (
        id            INTEGER PRIMARY KEY CHECK (id = 1),
        birthdate     TEXT    NOT NULL,
        life_expectancy INTEGER NOT NULL,
        kids_json     TEXT    NOT NULL DEFAULT '[]',
        daily_prompt_time TEXT NOT NULL DEFAULT '06:00',
        created_at    TEXT    NOT NULL
      );

      CREATE TABLE IF NOT EXISTS north_stars (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        text       TEXT    NOT NULL,
        created_at TEXT    NOT NULL,
        revised_at TEXT    NOT NULL
      );

      CREATE TABLE IF NOT EXISTS headings (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        north_star_id  INTEGER NOT NULL REFERENCES north_stars(id) ON DELETE CASCADE,
        label          TEXT    NOT NULL,
        detail         TEXT,
        sort           INTEGER NOT NULL DEFAULT 0,
        active         INTEGER NOT NULL DEFAULT 1
      );
      CREATE INDEX IF NOT EXISTS idx_headings_ns ON headings(north_star_id);

      CREATE TABLE IF NOT EXISTS degrees (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        heading_id    INTEGER REFERENCES headings(id) ON DELETE SET NULL,
        action        TEXT    NOT NULL,
        source        TEXT    NOT NULL CHECK (source IN ('manual','ai')),
        assigned_date TEXT    NOT NULL,
        completed_at  TEXT,
        UNIQUE(assigned_date)
      );
      CREATE INDEX IF NOT EXISTS idx_degrees_date ON degrees(assigned_date);

      CREATE TABLE IF NOT EXISTS log_entries (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        entry      TEXT    NOT NULL,
        degree_id  INTEGER REFERENCES degrees(id) ON DELETE SET NULL,
        created_at TEXT    NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_log_created ON log_entries(created_at DESC);
    `,
  },
  {
    // NULL means "never asked" — lets a future settings surface offer
    // "add children" only to users who explicitly said no, without
    // re-prompting anyone already through onboarding.
    version: 2,
    sql: `ALTER TABLE profile ADD COLUMN has_kids INTEGER;`,
  },
  {
    // Terminology: `headings` was confusing (collides with title/heading
    // in English). Product term is now `waypoints` — same concept, same
    // rows. Rename-in-place preserves every existing row and its FK link
    // from `degrees`. SQLite 3.25+ (bundled with expo-sqlite) rewrites
    // FK references in other tables automatically when a table or column
    // is renamed, provided `legacy_alter_table = OFF` — pin that here so
    // the migration behaves the same on every device regardless of
    // whatever the connection's default happened to be.
    version: 3,
    sql: `
      PRAGMA legacy_alter_table = OFF;
      ALTER TABLE headings RENAME TO waypoints;
      ALTER TABLE degrees RENAME COLUMN heading_id TO waypoint_id;
      DROP INDEX IF EXISTS idx_headings_ns;
      CREATE INDEX IF NOT EXISTS idx_waypoints_ns ON waypoints(north_star_id);
    `,
  },
  {
    // Per-waypoint "reached" state. NULL means not reached; a timestamp
    // is set when the user marks the waypoint as arrived at. Timestamp
    // rather than boolean because it's cheap and lets a later surface
    // read "reached 3 days ago" without another migration.
    version: 4,
    sql: `ALTER TABLE waypoints ADD COLUMN reached_at TEXT;`,
  },
];

export const LATEST_VERSION: number = MIGRATIONS.reduce(
  (max, m) => (m.version > max ? m.version : max),
  0,
);
