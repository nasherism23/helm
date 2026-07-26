/**
 * Date <-> string helpers scoped to the persistence layer.
 *
 * SQLite has no native date type, so:
 *  - Calendar dates (birthdates, `degrees.assigned_date`) round-trip
 *    as `YYYY-MM-DD` strings — time-of-day would be meaningless.
 *  - Timestamps (`created_at`, `revised_at`, `completed_at`) round-trip
 *    as UTC ISO 8601 strings.
 *
 * The helpers are exported for the db layer only; the domain outside
 * this folder speaks `Date`.
 */

export const formatIsoDate = (d: Date): string => {
  const y = d.getUTCFullYear().toString().padStart(4, '0');
  const m = (d.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = d.getUTCDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const parseIsoDate = (s: string): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!match) throw new Error(`invalid ISO date string: ${s}`);
  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
};

export const toIsoTimestamp = (d: Date): string => d.toISOString();

export const parseIsoTimestamp = (s: string): Date => {
  const t = new Date(s);
  if (Number.isNaN(t.getTime())) throw new Error(`invalid ISO timestamp: ${s}`);
  return t;
};
