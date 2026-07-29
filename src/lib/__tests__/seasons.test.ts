import { currentSeasonOrdinal, seasonForDate, seasonsRemaining, weekendsWithKid } from '../seasons';

// All Date literals use ISO 8601 with an explicit Z suffix so tests
// interpret them as UTC calendar days regardless of the runner's timezone.
const utc = (iso: string): Date => new Date(iso);

describe('seasonForDate', () => {
  it('names spring in March, April, May', () => {
    expect(seasonForDate(utc('2026-03-01T00:00:00Z'))).toBe('spring');
    expect(seasonForDate(utc('2026-04-15T00:00:00Z'))).toBe('spring');
    expect(seasonForDate(utc('2026-05-31T00:00:00Z'))).toBe('spring');
  });

  it('names summer in June, July, August', () => {
    expect(seasonForDate(utc('2026-06-01T00:00:00Z'))).toBe('summer');
    expect(seasonForDate(utc('2026-07-04T00:00:00Z'))).toBe('summer');
    expect(seasonForDate(utc('2026-08-31T00:00:00Z'))).toBe('summer');
  });

  it('names fall in September, October, November', () => {
    expect(seasonForDate(utc('2026-09-01T00:00:00Z'))).toBe('fall');
    expect(seasonForDate(utc('2026-10-15T00:00:00Z'))).toBe('fall');
    expect(seasonForDate(utc('2026-11-30T00:00:00Z'))).toBe('fall');
  });

  it('names winter across the December/January/February boundary', () => {
    expect(seasonForDate(utc('2026-12-01T00:00:00Z'))).toBe('winter');
    expect(seasonForDate(utc('2027-01-15T00:00:00Z'))).toBe('winter');
    expect(seasonForDate(utc('2027-02-28T00:00:00Z'))).toBe('winter');
  });
});

describe('seasonsRemaining', () => {
  it('counts one of each season per remaining year, plus the in-progress one', () => {
    // Born summer 1980, life expectancy 75 → dies mid-summer 2055.
    // On 2026-01-15 (winter), remaining years span 2026..2055.
    const result = seasonsRemaining(utc('1980-07-15T00:00:00Z'), 75, utc('2026-01-15T00:00:00Z'));

    // Springs, summers, falls all get one per year 2026..2055 = 30 each.
    // (Death mid-July 2055 falls inside summer 2055, so summer counts.)
    expect(result.springs).toBe(30);
    expect(result.summers).toBe(30);
    // Fall 2055: Sep 1 > death (Jul 15), so fall 2055 is not counted → 29 falls.
    expect(result.falls).toBe(29);
    // Winter in progress (started Dec 2025) plus one per year 2026..2054 = 30.
    // Winter 2055 starts Dec 1 2055 > death → not counted.
    expect(result.winters).toBe(30);
    // Christmases: Dec 25 for each year from 2026..2054 that lands before death.
    // 2055 Christmas is after Jul 15 2055 → not counted. So 29.
    expect(result.christmases).toBe(29);
  });

  it('returns all zeros when life expectancy is already exceeded', () => {
    const result = seasonsRemaining(utc('1900-01-01T00:00:00Z'), 75, utc('2026-07-01T00:00:00Z'));
    expect(result).toEqual({
      springs: 0,
      summers: 0,
      falls: 0,
      winters: 0,
      christmases: 0,
    });
  });

  it('returns zeros when now equals the death date exactly', () => {
    const birth = utc('1950-06-15T00:00:00Z');
    const now = utc('2025-06-15T00:00:00Z'); // birth + 75 years
    expect(seasonsRemaining(birth, 75, now)).toEqual({
      springs: 0,
      summers: 0,
      falls: 0,
      winters: 0,
      christmases: 0,
    });
  });

  it('counts the current season on a season-boundary day', () => {
    // On the very first day of summer, this summer must count.
    const result = seasonsRemaining(utc('1990-01-01T00:00:00Z'), 50, utc('2026-06-01T00:00:00Z'));
    // Death on 2040-01-01, remaining summers are 2026..2039 = 14.
    expect(result.summers).toBe(14);
    // Spring 2026 already ended on May 31 → not remaining. Springs 2027..2039 = 13.
    expect(result.springs).toBe(13);
  });

  it('handles a Feb 29 birthday without producing NaN or negatives', () => {
    // Leap-day birthday: date-fns clamps addYears to Feb 28 in non-leap
    // years. Death date is 2075-02-28. Every count must be finite and ≥ 0.
    const result = seasonsRemaining(utc('2000-02-29T00:00:00Z'), 75, utc('2026-03-15T00:00:00Z'));

    for (const value of Object.values(result)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(value)).toBe(true);
    }
    // Sanity: springs 2026..2074 (spring 2075 starts Mar 1 which is
    // after death Feb 28) → 49 springs.
    expect(result.springs).toBe(49);
  });

  it('counts a birthday landing on today without off-by-one drift', () => {
    // Person turns 40 today; life expectancy 80. They have 40 years left.
    const result = seasonsRemaining(utc('1986-06-15T00:00:00Z'), 80, utc('2026-06-15T00:00:00Z'));
    // Summers 2026..2065 inclusive: death 2066-06-15 is inside summer 2066.
    expect(result.summers).toBe(41);
  });

  it('is stable across UTC times on the same calendar day', () => {
    const birth = utc('1985-04-10T00:00:00Z');
    const morning = utc('2026-07-20T01:23:45Z');
    const evening = utc('2026-07-20T23:59:59Z');
    expect(seasonsRemaining(birth, 75, morning)).toEqual(seasonsRemaining(birth, 75, evening));
  });
});

describe('currentSeasonOrdinal', () => {
  it('gives ordinal 1 for the season a newborn is born into', () => {
    const birth = utc('2026-07-10T00:00:00Z');
    expect(currentSeasonOrdinal(birth, birth)).toEqual({ season: 'summer', ordinal: 1 });
  });

  it('counts summers correctly for a mid-life adult', () => {
    // Born summer 1983 → summer 2026 is their 44th summer.
    const birth = utc('1983-07-15T00:00:00Z');
    const now = utc('2026-07-20T00:00:00Z');
    expect(currentSeasonOrdinal(birth, now)).toEqual({ season: 'summer', ordinal: 44 });
  });

  it('handles the winter year-boundary — Jan of year N is winter of N-1', () => {
    // Born Dec 20, 2000: their first winter is winter-2000 (started Dec 1, 2000).
    // On Jan 15, 2026 the current season is winter-2025, which is their 26th.
    const birth = utc('2000-12-20T00:00:00Z');
    const now = utc('2026-01-15T00:00:00Z');
    expect(currentSeasonOrdinal(birth, now)).toEqual({ season: 'winter', ordinal: 26 });
  });

  it('increments the ordinal on the season-boundary day itself', () => {
    const birth = utc('1990-01-15T00:00:00Z');
    const dayBefore = currentSeasonOrdinal(birth, utc('2026-05-31T00:00:00Z'));
    const dayOf = currentSeasonOrdinal(birth, utc('2026-06-01T00:00:00Z'));
    expect(dayBefore.season).toBe('spring');
    expect(dayOf.season).toBe('summer');
    expect(dayOf.ordinal).toBe(37);
  });

  it('counts a partial first winter for someone born mid-January', () => {
    // Born Jan 5, 1990 → born into winter-1989 (started Dec 1, 1989).
    // On Jan 20, 2026 they are in winter-2025 = their 37th winter.
    const birth = utc('1990-01-05T00:00:00Z');
    const now = utc('2026-01-20T00:00:00Z');
    expect(currentSeasonOrdinal(birth, now)).toEqual({ season: 'winter', ordinal: 37 });
  });

  // The SeasonRing counter label reads `{season word} {ordinal} of
  // {lifeExpectancy}` and the season word is looked up from the tuple
  // this returns. These four cases lock in that every season maps to a
  // distinct word so a winter test on device never renders "SUMMER 46".
  it('returns spring for a spring date, counting from birth', () => {
    // Born Apr 10, 1985 → their first spring is 1985. Apr 15, 2026 is
    // their 42nd spring (1985 + 41 = 2026).
    const birth = utc('1985-04-10T00:00:00Z');
    const now = utc('2026-04-15T00:00:00Z');
    expect(currentSeasonOrdinal(birth, now)).toEqual({ season: 'spring', ordinal: 42 });
  });

  it('returns fall for a fall date, counting from birth', () => {
    // Born Oct 3, 1990 → their first fall is 1990. Oct 20, 2026 is
    // their 37th fall (1990 + 36 = 2026).
    const birth = utc('1990-10-03T00:00:00Z');
    const now = utc('2026-10-20T00:00:00Z');
    expect(currentSeasonOrdinal(birth, now)).toEqual({ season: 'fall', ordinal: 37 });
  });

  it('is stable across UTC times on the same calendar day', () => {
    const birth = utc('1985-04-10T00:00:00Z');
    const morning = utc('2026-07-20T01:00:00Z');
    const evening = utc('2026-07-20T22:00:00Z');
    expect(currentSeasonOrdinal(birth, morning)).toEqual(currentSeasonOrdinal(birth, evening));
  });
});

describe('weekendsWithKid', () => {
  it('returns a plausible count for a young child', () => {
    // Kid born 2024-01-01, now 2026-01-01. 16 years remain. Expect roughly
    // 52 weekends per year → about 830, well inside [800, 850].
    const count = weekendsWithKid(utc('2024-01-01T00:00:00Z'), utc('2026-01-01T00:00:00Z'));
    expect(count).toBeGreaterThanOrEqual(800);
    expect(count).toBeLessThanOrEqual(850);
  });

  it('counts today as a weekend if today is Saturday', () => {
    // 2026-08-01 is a Saturday. Kid turns 18 the very next Sunday
    // (2026-08-02): only today's Saturday remains.
    const now = utc('2026-08-01T00:00:00Z');
    const kidBirthdate = utc('2008-08-02T00:00:00Z');
    expect(weekendsWithKid(kidBirthdate, now)).toBe(1);
  });

  it('returns 0 when the kid is already 18', () => {
    const kidBirthdate = utc('2000-01-01T00:00:00Z');
    const now = utc('2026-01-01T00:00:00Z');
    expect(weekendsWithKid(kidBirthdate, now)).toBe(0);
  });

  it('returns 0 on the 18th birthday itself — no bonus round leaks through', () => {
    const birth = utc('2008-06-15T00:00:00Z');
    const eighteenth = utc('2026-06-15T00:00:00Z');
    expect(weekendsWithKid(birth, eighteenth)).toBe(0);
  });

  it('returns 0 when no Saturday falls before the 18th birthday', () => {
    // Kid turns 18 on Monday; today is Sunday. No Saturday in [now, 18th).
    const now = utc('2026-06-14T00:00:00Z'); // Sunday
    const kidBirthdate = utc('2008-06-15T00:00:00Z'); // Monday
    expect(weekendsWithKid(kidBirthdate, now)).toBe(0);
  });

  it('never returns a negative number for a kid long past 18', () => {
    const count = weekendsWithKid(utc('1990-01-01T00:00:00Z'), utc('2026-01-01T00:00:00Z'));
    expect(count).toBe(0);
  });

  it('handles a Feb 29 birthday by clamping the 18th to Feb 28', () => {
    // Kid born 2004-02-29. Their "18th birthday" per date-fns is 2022-02-28.
    // On 2026-01-01 they are well past 18 → 0.
    expect(weekendsWithKid(utc('2004-02-29T00:00:00Z'), utc('2026-01-01T00:00:00Z'))).toBe(0);
  });

  it('is stable across UTC times on the same calendar day', () => {
    const kidBirthdate = utc('2015-05-10T00:00:00Z');
    const morning = utc('2026-07-20T01:00:00Z');
    const evening = utc('2026-07-20T22:00:00Z');
    expect(weekendsWithKid(kidBirthdate, morning)).toBe(weekendsWithKid(kidBirthdate, evening));
  });
});
