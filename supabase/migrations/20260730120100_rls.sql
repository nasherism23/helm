-- Row-Level Security — every user-owned table.
--
-- Rules:
--   * ENABLE RLS on every table. Default-deny under RLS: with no
--     policy, no row is returned, no row can be written — the safest
--     posture, and required so a mis-scoped select never leaks.
--   * One FOR ALL policy per table covering SELECT/INSERT/UPDATE/DELETE
--     with the same predicate. Cleaner audit than four separate ones.
--   * profiles keys on `id = auth.uid()` (id is the user's uid).
--     Every other table keys on `user_id = auth.uid()`.
--   * usage is exceptional: user-owned so a client can read its own
--     token spend, but INSERT is only ever done from an Edge Function
--     using the caller's JWT. We could tighten to SELECT-only via a
--     more restrictive policy, but keeping FOR ALL means an
--     accidentally-anon insert still respects user_id — same predicate
--     as everything else. Edge Functions ARE server-side, and MUST use
--     the caller's JWT (not service_role) so writes carry an
--     auth.uid(). Service_role bypasses RLS and is reserved for the
--     RevenueCat webhook, which does not touch these tables.
--
-- CREATE POLICY has no IF NOT EXISTS; DROP first to make this file
-- re-runnable during development.

ALTER TABLE profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE north_stars  ENABLE ROW LEVEL SECURITY;
ALTER TABLE waypoints    ENABLE ROW LEVEL SECURITY;
ALTER TABLE degrees      ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_entries  ENABLE ROW LEVEL SECURITY;
ALTER TABLE reflections  ENABLE ROW LEVEL SECURITY;
ALTER TABLE positions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage        ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles: self"    ON profiles;
DROP POLICY IF EXISTS "north_stars: self" ON north_stars;
DROP POLICY IF EXISTS "waypoints: self"   ON waypoints;
DROP POLICY IF EXISTS "degrees: self"     ON degrees;
DROP POLICY IF EXISTS "log_entries: self" ON log_entries;
DROP POLICY IF EXISTS "reflections: self" ON reflections;
DROP POLICY IF EXISTS "positions: self"   ON positions;
DROP POLICY IF EXISTS "usage: self"       ON usage;

CREATE POLICY "profiles: self" ON profiles
  FOR ALL TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "north_stars: self" ON north_stars
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "waypoints: self" ON waypoints
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "degrees: self" ON degrees
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "log_entries: self" ON log_entries
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "reflections: self" ON reflections
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "positions: self" ON positions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "usage: self" ON usage
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
