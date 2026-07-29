/**
 * Pure geometry for the Season Ring.
 *
 * Given how many instances of the current season the user has lived
 * (`ordinal`, 1-indexed and inclusive of the current one) and how many
 * total instances the expected span covers (`span` = lifeExpectancy in
 * years — the denominator in `SUMMER 43 of 75`), return one entry per
 * tick around the rim, with the angle at which to draw it and its
 * visual role.
 *
 * Angle convention: 0° is 12 o'clock, angles grow clockwise. This is the
 * opposite of standard math convention but the natural one for a
 * compass, and the one the needle will follow.
 *
 * The helper stays pure and framework-free so its edge cases are unit
 * tested without mounting a component. See seasonRingGeometry.test.ts.
 */

export type TickKind = 'lived' | 'current' | 'remaining';

export type Tick = {
  index: number;
  angleDeg: number;
  kind: TickKind;
};

export type RingGeometry = {
  ticks: Tick[];
  /**
   * True when the user has lived more instances of the current season
   * than the expected span. The ring reads all-lived (`sea.400`) with
   * no distinct current-season mark. Callers key the "bonus round"
   * copy variant (DESIGN §8 voice) off this flag rather than off
   * (ordinal > span) directly.
   */
  pastExpectancy: boolean;
};

export const computeRingGeometry = (ordinal: number, span: number): RingGeometry => {
  if (!Number.isInteger(span) || span < 1) {
    throw new Error(`span must be a positive integer year count, got ${span}`);
  }
  if (!Number.isInteger(ordinal) || ordinal < 1) {
    throw new Error(`ordinal must be a positive integer, got ${ordinal}`);
  }

  const pastExpectancy = ordinal > span;
  const currentIndex = pastExpectancy ? -1 : ordinal - 1;
  const degPerTick = 360 / span;

  const ticks: Tick[] = [];
  for (let i = 0; i < span; i += 1) {
    let kind: TickKind;
    if (i < currentIndex) kind = 'lived';
    else if (i === currentIndex) kind = 'current';
    else if (pastExpectancy) kind = 'lived';
    else kind = 'remaining';

    ticks.push({ index: i, angleDeg: i * degPerTick, kind });
  }

  return { ticks, pastExpectancy };
};
