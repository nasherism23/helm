import { buildRevealSchedule } from '../revealSchedule';

describe('buildRevealSchedule', () => {
  it('rejects non-positive span', () => {
    expect(() => buildRevealSchedule(0, 2500)).toThrow();
    expect(() => buildRevealSchedule(-1, 2500)).toThrow();
    expect(() => buildRevealSchedule(1.5, 2500)).toThrow();
  });

  it('rejects non-positive duration', () => {
    expect(() => buildRevealSchedule(75, 0)).toThrow();
    expect(() => buildRevealSchedule(75, -100)).toThrow();
  });

  it('produces one entry per tick', () => {
    expect(buildRevealSchedule(75, 2500)).toHaveLength(75);
    expect(buildRevealSchedule(1, 2500)).toHaveLength(1);
    expect(buildRevealSchedule(100, 2500)).toHaveLength(100);
  });

  it('lands the final tick exactly at totalMs', () => {
    const s = buildRevealSchedule(75, 2500);
    expect(s.at(-1)).toBeCloseTo(2500, 6);
  });

  it('is strictly increasing', () => {
    const s = buildRevealSchedule(50, 2500);
    for (let i = 1; i < s.length; i += 1) {
      const prev = s[i - 1];
      const cur = s[i];
      if (prev === undefined || cur === undefined) throw new Error('unreachable');
      expect(cur).toBeGreaterThan(prev);
    }
  });

  it('accelerates: intervals shrink over time', () => {
    const s = buildRevealSchedule(50, 2500);
    const first = (s[0] ?? 0) - 0;
    const last = (s[s.length - 1] ?? 0) - (s[s.length - 2] ?? 0);
    expect(last).toBeLessThan(first);
  });
});
