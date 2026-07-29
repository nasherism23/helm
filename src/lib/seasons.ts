/**
 * Seasons math — the core of Phase 1's counter.
 *
 * These functions are pure and take every input they need. No React, no
 * Expo, no reading of the system clock inside the module. Callers pass
 * `now` so the counter is testable and deterministic.
 *
 * Timezone: all comparisons operate on the UTC calendar. Passing a Date
 * constructed in local time is fine — only its UTC year/month/day are
 * consulted. This keeps results identical across environments (tests,
 * device, edge function) without requiring a timezone library.
 *
 * Seasons: meteorological, Northern Hemisphere.
 *   Spring — Mar, Apr, May
 *   Summer — Jun, Jul, Aug
 *   Fall   — Sep, Oct, Nov
 *   Winter — Dec, Jan, Feb (a winter is keyed by its December year)
 *
 * Southern Hemisphere and astronomical (equinox/solstice) seasons are
 * out of scope for launch — see docs/gates.md.
 */

import { addYears } from 'date-fns';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';

export type SeasonCounts = {
  springs: number;
  summers: number;
  falls: number;
  winters: number;
  christmases: number;
};

export type SeasonOrdinal = {
  season: Season;
  ordinal: number;
};

const SEASONS: readonly Season[] = ['spring', 'summer', 'fall', 'winter'];

const PLURAL: Record<Season, keyof Omit<SeasonCounts, 'christmases'>> = {
  spring: 'springs',
  summer: 'summers',
  fall: 'falls',
  winter: 'winters',
};

// A season instance is [start, end) on the UTC calendar.
type Interval = { start: Date; end: Date };

const utcDate = (year: number, monthIndex: number, day: number): Date =>
  new Date(Date.UTC(year, monthIndex, day));

/**
 * Reduce any Date to a canonical UTC-midnight Date matching its UTC
 * calendar day. Downstream comparisons treat inputs as calendar dates,
 * not instants — so a birthdate carries no time-of-day meaning.
 */
const toCalendarDay = (d: Date): Date =>
  utcDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

const seasonRange = (season: Season, year: number): Interval => {
  switch (season) {
    case 'spring':
      return { start: utcDate(year, 2, 1), end: utcDate(year, 5, 1) };
    case 'summer':
      return { start: utcDate(year, 5, 1), end: utcDate(year, 8, 1) };
    case 'fall':
      return { start: utcDate(year, 8, 1), end: utcDate(year, 11, 1) };
    case 'winter':
      return { start: utcDate(year, 11, 1), end: utcDate(year + 1, 2, 1) };
  }
};

/**
 * Which season is `date` in? Winter spans a year boundary; Jan/Feb belong
 * to the winter that started in the previous December.
 */
export const seasonForDate = (date: Date): Season => {
  const month = date.getUTCMonth();
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'fall';
  return 'winter';
};

/**
 * How many of each season remain between `now` and the person's
 * estimated death date. A season counts as remaining if any part of
 * it falls on or after `now` and before the death date — so if today
 * is the first of June, this summer still counts.
 *
 * Christmases are the same idea for December 25.
 *
 * Returns all zeros if `now` is at or past the death date; no negatives.
 */
export const seasonsRemaining = (
  birthdate: Date,
  lifeExpectancy: number,
  now: Date,
): SeasonCounts => {
  const zero: SeasonCounts = {
    springs: 0,
    summers: 0,
    falls: 0,
    winters: 0,
    christmases: 0,
  };

  const nowDay = toCalendarDay(now);
  const deathDay = toCalendarDay(addYears(toCalendarDay(birthdate), lifeExpectancy));

  if (nowDay.getTime() >= deathDay.getTime()) return zero;

  const counts: SeasonCounts = { ...zero };

  // Winter spans a year boundary, so we start one year before `now`
  // to catch an in-progress winter that began the previous December.
  const startYear = nowDay.getUTCFullYear() - 1;
  const endYear = deathDay.getUTCFullYear();

  for (let year = startYear; year <= endYear; year += 1) {
    for (const season of SEASONS) {
      const { start, end } = seasonRange(season, year);
      if (end.getTime() > nowDay.getTime() && start.getTime() < deathDay.getTime()) {
        counts[PLURAL[season]] += 1;
      }
    }

    const christmas = utcDate(year, 11, 25);
    if (christmas.getTime() >= nowDay.getTime() && christmas.getTime() < deathDay.getTime()) {
      counts.christmases += 1;
    }
  }

  return counts;
};

/**
 * The current season and how many instances of it the person has lived
 * through, counting the one they are currently in. The first partial
 * season a newborn is born into counts as their first — even if they
 * were born on its last day.
 *
 * Display invariant: the counter reads `SUMMER 43 of 75`, where the
 * denominator is `lifeExpectancy` in years, unchanged across seasons.
 * That works because there is exactly one instance of each season per
 * year, so the expected count of the current season type equals the
 * number of years. Do not "fix" this by returning a per-season total or
 * dividing by four — the framing is intentional and matches DESIGN §4.
 */
export const currentSeasonOrdinal = (birthdate: Date, now: Date): SeasonOrdinal => {
  const nowDay = toCalendarDay(now);
  const birthDay = toCalendarDay(birthdate);
  const season = seasonForDate(nowDay);

  const startYear = birthDay.getUTCFullYear() - 1;
  const endYear = nowDay.getUTCFullYear();

  let ordinal = 0;
  for (let year = startYear; year <= endYear; year += 1) {
    const { start, end } = seasonRange(season, year);
    if (start.getTime() <= nowDay.getTime() && end.getTime() > birthDay.getTime()) {
      ordinal += 1;
    }
  }

  return { season, ordinal };
};

/**
 * Count Saturdays remaining between `now` (inclusive if today is a
 * Saturday) and the kid's 18th birthday (exclusive). Each Saturday
 * stands for one weekend with the child.
 *
 * Saturdays only, by design: pairing with the following Sunday would
 * either drop the final weekend of the interval (if the 18th lands
 * mid-weekend) or drift the count off the "~52 per year" figure the
 * onboarding copy leans on. The Saturday is the count.
 *
 * Returns 0 if the kid is already 18 or older on `now`. No negatives.
 */
export const weekendsWithKid = (kidBirthdate: Date, now: Date): number => {
  const nowDay = toCalendarDay(now);
  const eighteenth = toCalendarDay(addYears(toCalendarDay(kidBirthdate), 18));

  if (nowDay.getTime() >= eighteenth.getTime()) return 0;

  const dayOfWeek = nowDay.getUTCDay();
  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7;
  const firstSaturdayMs = nowDay.getTime() + daysUntilSaturday * MS_PER_DAY;

  if (firstSaturdayMs >= eighteenth.getTime()) return 0;

  const spanMs = eighteenth.getTime() - firstSaturdayMs;
  return Math.floor(spanMs / MS_PER_WEEK) + 1;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * MS_PER_DAY;
