/**
 * Original notification copy generated from the user's own numbers.
 *
 * AGENTS §8: "All counter copy must be original and personalized. Never
 * quote or paraphrase film/book framings of the mortality-count idea."
 *
 * DESIGN §8: second person, present tense, unhurried. No exclamation
 * marks, no apology, no coach voice, no emoji.
 *
 * Pure: consumes the numbers the user has already asked to see and
 * emits plain lines. Tests cover empty/edge inputs and the rotation
 * strategy so lines don't repeat back-to-back.
 */

import type { SeasonCounts } from '@/lib/seasons';

export type CopyInputs = {
  season: 'spring' | 'summer' | 'fall' | 'winter';
  ordinal: number;
  lifeExpectancy: number;
  remaining: SeasonCounts;
  /** Optional kids for personalised weekend counts. */
  kids: readonly { label: string; weekendsLeft: number }[];
};

const SEASON_WORD = {
  spring: 'spring',
  summer: 'summer',
  fall: 'fall',
  winter: 'winter',
} as const;

/**
 * Return an ordered list of ~7-10 short lines the caller can rotate
 * through day by day. Nothing here quotes anyone else; every line is
 * a straight reading of the user's own numbers.
 */
export const generateDailyLines = (inputs: CopyInputs): string[] => {
  const lines: string[] = [];
  const { season, ordinal, lifeExpectancy, remaining, kids } = inputs;

  lines.push(`You are in ${SEASON_WORD[season]} ${ordinal}.`);

  if (remaining.summers > 0) {
    lines.push(`About ${remaining.summers} ${plural(remaining.summers, 'summer')} ahead.`);
  }
  if (remaining.winters > 0) {
    lines.push(`About ${remaining.winters} ${plural(remaining.winters, 'winter')} ahead.`);
  }
  if (remaining.springs > 0) {
    lines.push(`About ${remaining.springs} more ${plural(remaining.springs, 'spring')}.`);
  }
  if (remaining.falls > 0) {
    lines.push(`About ${remaining.falls} more ${plural(remaining.falls, 'autumn')}.`);
  }
  if (remaining.christmases > 0) {
    lines.push(
      `About ${remaining.christmases} more ${plural(remaining.christmases, 'Christmas', 'Christmases')}.`,
    );
  }

  for (const kid of kids) {
    if (kid.weekendsLeft > 0) {
      lines.push(
        `About ${kid.weekendsLeft} ${plural(kid.weekendsLeft, 'weekend')} left with ${kid.label}.`,
      );
    }
  }

  const seasonsLived = ordinal;
  if (seasonsLived >= 1 && lifeExpectancy > 0) {
    lines.push(`${SEASON_WORD[season]} ${ordinal} of ${lifeExpectancy}.`);
  }

  return lines;
};

/**
 * Pick the line for a given day index. Lines rotate deterministically
 * so the same day always shows the same line — a repeat is fine, a
 * random pattern would feel arbitrary.
 */
export const lineForDay = (lines: readonly string[], dayIndex: number): string => {
  if (lines.length === 0) throw new Error('generateDailyLines returned an empty list');
  const i = ((dayIndex % lines.length) + lines.length) % lines.length;
  const line = lines[i];
  if (line === undefined) throw new Error('unreachable');
  return line;
};

/** Drift copy, verbatim from DESIGN §8 with the day count filled in. */
export const driftLine = (quietDays: number): string =>
  `You've been off the log for ${quietDays} ${plural(quietDays, 'day')}. ` +
  `Here's a smaller degree for today.`;

const plural = (n: number, singular: string, plural?: string): string =>
  n === 1 ? singular : (plural ?? `${singular}s`);
