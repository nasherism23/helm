-- Helm — initial Supabase schema (Arc 3, Session 1).
--
-- Mirrors the local expo-sqlite shapes in src/lib/db so the next
-- session's sync layer can move rows without translating field names.
-- Shape notes:
--   * ids are uuid (Postgres) vs. int autoincrement (SQLite). The sync
--     layer will map local ints → remote uuids via a per-table
--     mapping table added on the client. That work is not in scope
--     for this migration.
--   * degrees.source accepts 'curated' in addition to 'manual'/'ai'
--     per AGENTS.md §3; the local SQLite CHECK constraint currently
--     only allows ('manual','ai') and will need a local migration to
--     add 'curated' before sync ships. Not this session.
--   * waypoints.reached_at + profiles.has_kids extend AGENTS.md §3
--     to match state the local DB already carries (local migrations
--     3–4 + 2). Documenting the extension here so §3 gets an update
--     later — no shape drift between local and remote.
--   * free_waypoints_generated_at + free_degree_generated_at are the
--     "free taste of paid" one-shot flags (AGENTS.md §4). Stored on
--     profiles per the design decision — no separate entitlements
--     table for a two-flag concept.
--   * positions is one-row-per-waypoint upserted (unique on
--     user_id, waypoint_id). No history in v1 — the AI reads the
--     latest note, the row updates in place. History can be added
--     later via a positions_history append-only table without
--     breaking the read path.
--   * usage rows are append-only; the cost alert query runs off
--     occurred_at + user_id + cost_usd.

-- Extensions ------------------------------------------------------
-- gen_random_uuid() lives in pgcrypto on older Postgres; Supabase
-- ships both pgcrypto + uuid-ossp enabled by default, but assert
-- pgcrypto here so the migration is portable.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- profiles --------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id                              uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  birthdate                       date        NOT NULL,
  life_expectancy                 int         NOT NULL DEFAULT 75,
  kids                            jsonb       NOT NULL DEFAULT '[]'::jsonb,
  has_kids                        boolean,
  daily_prompt_time               time        NOT NULL DEFAULT '06:00',
  free_waypoints_generated_at     timestamptz,
  free_degree_generated_at        timestamptz,
  created_at                      timestamptz NOT NULL DEFAULT now()
);

-- north_stars -----------------------------------------------------
CREATE TABLE IF NOT EXISTS north_stars (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  text        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  revised_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_north_stars_user ON north_stars(user_id);

-- waypoints -------------------------------------------------------
CREATE TABLE IF NOT EXISTS waypoints (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  north_star_id  uuid        NOT NULL REFERENCES north_stars(id) ON DELETE CASCADE,
  label          text        NOT NULL,
  detail         text,
  sort           int         NOT NULL DEFAULT 0,
  active         boolean     NOT NULL DEFAULT true,
  reached_at     timestamptz
);
CREATE INDEX IF NOT EXISTS idx_waypoints_user ON waypoints(user_id);
CREATE INDEX IF NOT EXISTS idx_waypoints_ns ON waypoints(north_star_id);

-- degrees ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS degrees (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  waypoint_id    uuid        REFERENCES waypoints(id) ON DELETE SET NULL,
  action         text        NOT NULL,
  source         text        NOT NULL CHECK (source IN ('ai','curated','manual')),
  assigned_date  date        NOT NULL,
  completed_at   timestamptz,
  UNIQUE (user_id, assigned_date)
);
CREATE INDEX IF NOT EXISTS idx_degrees_user_date ON degrees(user_id, assigned_date DESC);

-- log_entries -----------------------------------------------------
CREATE TABLE IF NOT EXISTS log_entries (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry       text        NOT NULL,
  degree_id   uuid        REFERENCES degrees(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_log_entries_user_created ON log_entries(user_id, created_at DESC);

-- reflections -----------------------------------------------------
CREATE TABLE IF NOT EXISTS reflections (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start  date        NOT NULL,
  body        text        NOT NULL,
  model       text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);
CREATE INDEX IF NOT EXISTS idx_reflections_user ON reflections(user_id, week_start DESC);

-- positions -------------------------------------------------------
-- One row per (user, waypoint), upserted. Latest note wins; no
-- history in v1.
CREATE TABLE IF NOT EXISTS positions (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  waypoint_id  uuid        NOT NULL REFERENCES waypoints(id) ON DELETE CASCADE,
  note         text        NOT NULL DEFAULT '',
  source       text        NOT NULL DEFAULT 'user' CHECK (source IN ('user','ai')),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, waypoint_id)
);
CREATE INDEX IF NOT EXISTS idx_positions_user ON positions(user_id);

-- usage -----------------------------------------------------------
-- Append-only token/cost log for the AI edge functions. Cost alert
-- queries `sum(cost_usd)` per user per month.
CREATE TABLE IF NOT EXISTS usage (
  id             uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid           NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  function_name  text           NOT NULL CHECK (function_name IN ('generate-waypoints','generate-degree','weekly-reflection')),
  model          text           NOT NULL,
  input_tokens   int            NOT NULL DEFAULT 0,
  output_tokens  int            NOT NULL DEFAULT 0,
  cost_usd       numeric(10,6)  NOT NULL DEFAULT 0,
  request_id     text,
  occurred_at    timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_usage_user_time ON usage(user_id, occurred_at DESC);
