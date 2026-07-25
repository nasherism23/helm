import { computeRingGeometry } from '../seasonRingGeometry';

describe('computeRingGeometry', () => {
  it('produces one tick per year of the span', () => {
    const { ticks } = computeRingGeometry(43, 75);
    expect(ticks).toHaveLength(75);
  });

  it('marks the first tick current for a newborn (ordinal 1)', () => {
    const { ticks, pastExpectancy } = computeRingGeometry(1, 75);
    expect(pastExpectancy).toBe(false);
    expect(ticks[0]?.kind).toBe('current');
    expect(ticks.slice(1).every((t) => t.kind === 'remaining')).toBe(true);
  });

  it('marks the final tick current when ordinal equals span', () => {
    const { ticks, pastExpectancy } = computeRingGeometry(75, 75);
    expect(pastExpectancy).toBe(false);
    expect(ticks[74]?.kind).toBe('current');
    expect(ticks.slice(0, 74).every((t) => t.kind === 'lived')).toBe(true);
  });

  it('splits lived / current / remaining in the middle of a span', () => {
    const { ticks } = computeRingGeometry(43, 75);
    expect(ticks.slice(0, 42).every((t) => t.kind === 'lived')).toBe(true);
    expect(ticks[42]?.kind).toBe('current');
    expect(ticks.slice(43).every((t) => t.kind === 'remaining')).toBe(true);
  });

  it('fills the ring with lived ticks and flags past-expectancy when ordinal > span', () => {
    const { ticks, pastExpectancy } = computeRingGeometry(92, 75);
    expect(pastExpectancy).toBe(true);
    expect(ticks).toHaveLength(75);
    expect(ticks.every((t) => t.kind === 'lived')).toBe(true);
  });

  it('starts at 0° (12 o clock) and spaces ticks evenly clockwise', () => {
    const { ticks } = computeRingGeometry(1, 4);
    expect(ticks.map((t) => t.angleDeg)).toEqual([0, 90, 180, 270]);
  });

  it('keeps the last tick strictly below 360° so it never overlaps the first', () => {
    const { ticks } = computeRingGeometry(1, 120);
    expect(ticks.at(-1)?.angleDeg).toBeLessThan(360);
  });

  it('remains legible geometrically at a long span (120 ticks)', () => {
    const { ticks } = computeRingGeometry(1, 120);
    expect(ticks).toHaveLength(120);
    const gap = (ticks[1]?.angleDeg ?? 0) - (ticks[0]?.angleDeg ?? 0);
    expect(gap).toBeCloseTo(3);
  });

  it('rejects a non-integer or non-positive span', () => {
    expect(() => computeRingGeometry(1, 0)).toThrow();
    expect(() => computeRingGeometry(1, -1)).toThrow();
    expect(() => computeRingGeometry(1, 75.5)).toThrow();
  });

  it('rejects a non-integer or non-positive ordinal', () => {
    expect(() => computeRingGeometry(0, 75)).toThrow();
    expect(() => computeRingGeometry(-1, 75)).toThrow();
    expect(() => computeRingGeometry(1.5, 75)).toThrow();
  });
});
