import { formatIsoDate, parseIsoDate, parseIsoTimestamp, toIsoTimestamp } from '../datetime';

describe('date/time helpers', () => {
  describe('formatIsoDate', () => {
    it('formats midnight UTC as YYYY-MM-DD', () => {
      expect(formatIsoDate(new Date(Date.UTC(2026, 6, 25)))).toBe('2026-07-25');
    });
    it('pads single-digit months and days', () => {
      expect(formatIsoDate(new Date(Date.UTC(2026, 0, 3)))).toBe('2026-01-03');
    });
    it('handles leap-day', () => {
      expect(formatIsoDate(new Date(Date.UTC(2028, 1, 29)))).toBe('2028-02-29');
    });
  });

  describe('parseIsoDate', () => {
    it('round-trips through formatIsoDate', () => {
      const d = new Date(Date.UTC(2026, 6, 25));
      expect(parseIsoDate(formatIsoDate(d)).getTime()).toBe(d.getTime());
    });
    it('rejects malformed strings', () => {
      expect(() => parseIsoDate('2026-7-25')).toThrow();
      expect(() => parseIsoDate('not-a-date')).toThrow();
      expect(() => parseIsoDate('2026-07-25T00:00:00Z')).toThrow();
    });
  });

  describe('toIsoTimestamp / parseIsoTimestamp', () => {
    it('round-trips', () => {
      const d = new Date(Date.UTC(2026, 6, 25, 13, 30, 45));
      expect(parseIsoTimestamp(toIsoTimestamp(d)).getTime()).toBe(d.getTime());
    });
    it('rejects garbage', () => {
      expect(() => parseIsoTimestamp('nope')).toThrow();
    });
  });
});
