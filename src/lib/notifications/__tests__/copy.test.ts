import { driftLine, generateDailyLines, lineForDay } from '../copy';

const baseInputs = {
  season: 'summer' as const,
  ordinal: 43,
  lifeExpectancy: 75,
  remaining: { summers: 32, winters: 32, springs: 32, falls: 32, christmases: 32 },
  kids: [],
};

describe('generateDailyLines', () => {
  it('opens with the season/ordinal reading', () => {
    const lines = generateDailyLines(baseInputs);
    expect(lines[0]).toBe('You are in summer 43.');
  });

  it('includes per-season remaining lines when > 0', () => {
    const lines = generateDailyLines(baseInputs);
    expect(lines.some((l) => /32 summers/.test(l))).toBe(true);
    expect(lines.some((l) => /32 winters/.test(l))).toBe(true);
    expect(lines.some((l) => /32 more autumns/.test(l))).toBe(true);
    expect(lines.some((l) => /32 more springs/.test(l))).toBe(true);
    expect(lines.some((l) => /32 more Christmases/.test(l))).toBe(true);
  });

  it('omits per-season lines when the count is zero', () => {
    const lines = generateDailyLines({
      ...baseInputs,
      remaining: { summers: 0, winters: 0, springs: 0, falls: 0, christmases: 0 },
    });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('You are in summer 43.');
    expect(lines[1]).toBe('summer 43 of 75.');
  });

  it('renders singulars correctly (1 summer, not 1 summers)', () => {
    const lines = generateDailyLines({
      ...baseInputs,
      remaining: { summers: 1, winters: 1, springs: 1, falls: 1, christmases: 1 },
    });
    expect(lines).toContain('About 1 summer ahead.');
    expect(lines).toContain('About 1 winter ahead.');
    expect(lines).toContain('About 1 more spring.');
    expect(lines).toContain('About 1 more autumn.');
    expect(lines).toContain('About 1 more Christmas.');
  });

  it('includes weekends-with-kid lines when applicable', () => {
    const lines = generateDailyLines({
      ...baseInputs,
      kids: [{ label: 'my daughter', weekendsLeft: 400 }],
    });
    expect(lines.some((l) => /400 weekends left with my daughter/.test(l))).toBe(true);
  });

  it('omits kids whose weekendsLeft is 0', () => {
    const lines = generateDailyLines({
      ...baseInputs,
      kids: [{ label: 'grown kid', weekendsLeft: 0 }],
    });
    expect(lines.some((l) => /weekends left/.test(l))).toBe(false);
  });
});

describe('lineForDay', () => {
  it('rotates deterministically', () => {
    const lines = ['a', 'b', 'c'];
    expect(lineForDay(lines, 0)).toBe('a');
    expect(lineForDay(lines, 1)).toBe('b');
    expect(lineForDay(lines, 2)).toBe('c');
    expect(lineForDay(lines, 3)).toBe('a');
  });

  it('handles negative day indices', () => {
    const lines = ['a', 'b', 'c'];
    expect(lineForDay(lines, -1)).toBe('c');
  });

  it('throws on empty input', () => {
    expect(() => lineForDay([], 0)).toThrow();
  });
});

describe('driftLine', () => {
  it('renders singulars and plurals', () => {
    expect(driftLine(1)).toBe(
      "You've been off the log for 1 day. Here's a smaller degree for today.",
    );
    expect(driftLine(6)).toBe(
      "You've been off the log for 6 days. Here's a smaller degree for today.",
    );
  });
});
