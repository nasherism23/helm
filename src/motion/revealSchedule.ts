/**
 * Timing schedule for the counter reveal (DESIGN §5).
 *
 * Ticks draw around the ring one season at a time, accelerating over
 * ~2.5s. "Accelerating" means later ticks arrive with shorter intervals,
 * so cumulative arrival time follows an ease-out cubic:
 *   t(u) = TOTAL * (1 - (1 - u)^3)  where u = i / span
 *
 * This gives an unhurried first tick and a rush at the end, matching
 * the "let it be slow, this screen is the entire product" note in §5.
 *
 * Pure so it can be exercised without mounting a component.
 */

export type RevealSchedule = number[];

export const buildRevealSchedule = (span: number, totalMs: number): RevealSchedule => {
  if (!Number.isInteger(span) || span < 1) {
    throw new Error(`span must be a positive integer, got ${span}`);
  }
  if (!Number.isFinite(totalMs) || totalMs <= 0) {
    throw new Error(`totalMs must be positive, got ${totalMs}`);
  }
  const schedule: RevealSchedule = [];
  for (let i = 1; i <= span; i += 1) {
    const u = i / span;
    const eased = 1 - (1 - u) ** 3;
    schedule.push(totalMs * eased);
  }
  return schedule;
};
