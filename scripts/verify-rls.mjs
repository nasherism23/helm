#!/usr/bin/env node
/**
 * Cross-account RLS proof — the mandatory test before RLS is called done.
 *
 * Creates two test users (anonymous sign-in if available; falls back to
 * pre-created credentials via env), inserts real rows as user A on
 * every user-owned table, then attempts to read AND write A's rows
 * from B's session. Every attempt MUST fail (empty select, 0 rows
 * touched, or policy violation on insert). Any exception is a leak.
 *
 * Usage:
 *   node scripts/verify-rls.mjs
 *
 * Requires:
 *   - .env with EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY
 *   - Schema + RLS migrations applied to the target project
 *   - Anonymous sign-in enabled in the Supabase project's Auth settings
 *     (Authentication → Providers → Anonymous), OR both of:
 *       RLS_TEST_USER_A_EMAIL + RLS_TEST_USER_A_PASSWORD
 *       RLS_TEST_USER_B_EMAIL + RLS_TEST_USER_B_PASSWORD
 *     set to two pre-created, email-confirmed users.
 *
 * Exits 0 on all-pass, non-zero on any failure. Prints a per-table
 * PASS/FAIL summary. Test users + rows are left behind — delete via
 * the Supabase dashboard when re-running gets noisy.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const eq = l.indexOf('=');
      return [l.slice(0, eq).trim(), l.slice(eq + 1).trim()];
    }),
);

const URL = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!URL || !KEY) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const makeClient = () => createClient(URL, KEY, { auth: { persistSession: false } });

async function signIn(client, label, emailEnv, passwordEnv) {
  const email = process.env[emailEnv];
  const password = process.env[passwordEnv];
  if (email && password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`${label}: sign-in with ${emailEnv} failed: ${error.message}`);
    return data.user;
  }
  const { data, error } = await client.auth.signInAnonymously();
  if (error) {
    throw new Error(
      `${label}: anonymous sign-in failed (${error.message}). Enable Anonymous auth in the Supabase dashboard OR set ${emailEnv} + ${passwordEnv}.`,
    );
  }
  return data.user;
}

const results = [];
const record = (table, check, pass, detail) => {
  results.push({ table, check, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${table.padEnd(14)}  ${check.padEnd(22)}  ${detail}`);
};

async function crossReadWrite({ table, tableLabel, uidColumn, ownerId, foreignRowId, insertRow, updatePatch }, b) {
  // 1. SELECT — B tries to read A's row by id. RLS: 0 rows.
  {
    const { data, error } = await b.from(table).select('*').eq('id', foreignRowId);
    const pass = !error && Array.isArray(data) && data.length === 0;
    record(tableLabel, 'B select A by id', pass, error ? `err ${error.code}: ${error.message}` : `rows=${data?.length ?? 'n/a'}`);
  }
  // 2. UPDATE — B tries to update A's row by id. RLS: 0 rows affected.
  {
    const { data, error } = await b.from(table).update(updatePatch).eq('id', foreignRowId).select();
    const pass = !error && Array.isArray(data) && data.length === 0;
    record(tableLabel, 'B update A by id', pass, error ? `err ${error.code}: ${error.message}` : `affected=${data?.length ?? 'n/a'}`);
  }
  // 3. DELETE — B tries to delete A's row by id. RLS: 0 rows affected.
  {
    const { data, error } = await b.from(table).delete().eq('id', foreignRowId).select();
    const pass = !error && Array.isArray(data) && data.length === 0;
    record(tableLabel, 'B delete A by id', pass, error ? `err ${error.code}: ${error.message}` : `affected=${data?.length ?? 'n/a'}`);
  }
  // 4. INSERT-with-A's-uid — B tries to insert a row impersonating A. WITH CHECK: policy violation.
  {
    const row = { ...insertRow, [uidColumn]: ownerId };
    const { data, error } = await b.from(table).insert(row).select();
    // Expect an RLS policy violation. PostgREST surfaces it as code 42501.
    const pass = !!error && (error.code === '42501' || /row-level security/i.test(error.message));
    record(tableLabel, "B insert with A's uid", pass, error ? `err ${error.code}: ${error.message.slice(0, 80)}` : `unexpected success rows=${data?.length}`);
  }
}

// ------------------------------------------------------------------
// Sign in two users
// ------------------------------------------------------------------
console.log('Signing in two test users…');
const a = makeClient();
const b = makeClient();
const userA = await signIn(a, 'A', 'RLS_TEST_USER_A_EMAIL', 'RLS_TEST_USER_A_PASSWORD');
const userB = await signIn(b, 'B', 'RLS_TEST_USER_B_EMAIL', 'RLS_TEST_USER_B_PASSWORD');
if (userA.id === userB.id) {
  console.error('A and B resolved to the same user id — the test is meaningless. Aborting.');
  process.exit(2);
}
console.log(`A: ${userA.id}`);
console.log(`B: ${userB.id}`);
console.log('');

// ------------------------------------------------------------------
// Seed data as user A (prereqs for FK-referenced rows)
// ------------------------------------------------------------------
console.log('Seeding A rows…');
async function insertAs(client, table, row) {
  const { data, error } = await client.from(table).insert(row).select().single();
  if (error) throw new Error(`seed ${table} failed: ${error.code} ${error.message}`);
  return data;
}

const aProfile = await insertAs(a, 'profiles', {
  id: userA.id,
  birthdate: '1985-06-01',
  life_expectancy: 80,
  daily_prompt_time: '06:00',
});
const aNorthStar = await insertAs(a, 'north_stars', { user_id: userA.id, text: 'Live near water' });
const aWaypoint = await insertAs(a, 'waypoints', { user_id: userA.id, north_star_id: aNorthStar.id, label: 'Move coastal', sort: 0 });
const aDegree = await insertAs(a, 'degrees', { user_id: userA.id, waypoint_id: aWaypoint.id, action: 'Email the realtor', source: 'manual', assigned_date: '2026-07-30' });
const aLog = await insertAs(a, 'log_entries', { user_id: userA.id, entry: 'A private log entry', degree_id: aDegree.id });
const aReflection = await insertAs(a, 'reflections', { user_id: userA.id, week_start: '2026-07-27', body: 'A private reflection', model: 'sonnet' });
const aPosition = await insertAs(a, 'positions', { user_id: userA.id, waypoint_id: aWaypoint.id, note: 'Just starting', source: 'user' });
const aUsage = await insertAs(a, 'usage', { user_id: userA.id, function_name: 'generate-waypoints', model: 'sonnet', input_tokens: 100, output_tokens: 50, cost_usd: 0.001 });
console.log('Seed OK');
console.log('');

// ------------------------------------------------------------------
// Cross-account attempts as user B
// ------------------------------------------------------------------
console.log('Cross-account attempts (all must fail / return empty):');
console.log('');

// profiles is keyed on id = auth.uid(), not user_id. Custom checks.
{
  const { data, error } = await b.from('profiles').select('*').eq('id', userA.id);
  record('profiles', 'B select A by id', !error && Array.isArray(data) && data.length === 0, error ? `err ${error.code}: ${error.message}` : `rows=${data?.length}`);
}
{
  const { data, error } = await b.from('profiles').update({ life_expectancy: 1 }).eq('id', userA.id).select();
  record('profiles', 'B update A by id', !error && Array.isArray(data) && data.length === 0, error ? `err ${error.code}: ${error.message}` : `affected=${data?.length}`);
}
{
  const { data, error } = await b.from('profiles').delete().eq('id', userA.id).select();
  record('profiles', 'B delete A by id', !error && Array.isArray(data) && data.length === 0, error ? `err ${error.code}: ${error.message}` : `affected=${data?.length}`);
}
{
  // B tries to insert a profile with A's id — WITH CHECK should reject.
  const { data, error } = await b.from('profiles').insert({ id: userA.id, birthdate: '1990-01-01', life_expectancy: 80, daily_prompt_time: '06:00' }).select();
  const pass = !!error && (error.code === '42501' || /row-level security/i.test(error.message));
  record('profiles', "B insert with A's id", pass, error ? `err ${error.code}: ${error.message.slice(0, 80)}` : `unexpected success rows=${data?.length}`);
}

await crossReadWrite({
  table: 'north_stars', tableLabel: 'north_stars', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aNorthStar.id,
  insertRow: { text: 'Impostor NS' },
  updatePatch: { text: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'waypoints', tableLabel: 'waypoints', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aWaypoint.id,
  insertRow: { north_star_id: aNorthStar.id, label: 'Impostor WP' },
  updatePatch: { label: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'degrees', tableLabel: 'degrees', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aDegree.id,
  insertRow: { waypoint_id: aWaypoint.id, action: 'Impostor step', source: 'manual', assigned_date: '2026-07-31' },
  updatePatch: { action: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'log_entries', tableLabel: 'log_entries', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aLog.id,
  insertRow: { entry: 'Impostor log' },
  updatePatch: { entry: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'reflections', tableLabel: 'reflections', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aReflection.id,
  insertRow: { week_start: '2026-08-03', body: 'Impostor reflection', model: 'sonnet' },
  updatePatch: { body: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'positions', tableLabel: 'positions', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aPosition.id,
  insertRow: { waypoint_id: aWaypoint.id, note: 'Impostor position', source: 'user' },
  updatePatch: { note: 'HACKED' },
}, b);

await crossReadWrite({
  table: 'usage', tableLabel: 'usage', uidColumn: 'user_id', ownerId: userA.id,
  foreignRowId: aUsage.id,
  insertRow: { function_name: 'generate-degree', model: 'haiku', input_tokens: 1, output_tokens: 1, cost_usd: 0 },
  updatePatch: { cost_usd: 999 },
}, b);

// ------------------------------------------------------------------
// Self-access sanity — A must still see their own rows
// ------------------------------------------------------------------
console.log('');
console.log('Self-access sanity (A must still see A):');
{
  const { data } = await a.from('waypoints').select('id').eq('id', aWaypoint.id);
  record('waypoints', 'A select A by id', Array.isArray(data) && data.length === 1, `rows=${data?.length}`);
}

// ------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------
const failed = results.filter((r) => !r.pass);
console.log('');
console.log(`Total checks: ${results.length}`);
console.log(`Passed:       ${results.length - failed.length}`);
console.log(`Failed:       ${failed.length}`);
if (failed.length > 0) {
  console.log('');
  console.log('FAILURES:');
  for (const f of failed) console.log(`  ${f.table} — ${f.check} — ${f.detail}`);
  process.exit(3);
}
console.log('');
console.log('ALL CHECKS PASSED — RLS is correctly blocking cross-account access on every table.');
