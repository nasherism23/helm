/**
 * Match user waypoints to curated action tags, then pick a
 * deterministic daily suggestion.
 *
 * `tagsForWaypoint` fuzzily maps a waypoint's label + optional detail to
 * the taxonomy in `actions.ts`. Keyword hits, case-insensitive. A
 * waypoint with no hits contributes no tags — never a wrong bias — and
 * the caller falls back to the whole library.
 *
 * `suggestForToday` is pure and deterministic on `todayIsoDate`: same
 * date, same suggestion. That is on purpose — a random pick each
 * render would feel arbitrary and the reveal-adjacent moments in the
 * app depend on the suggestion staying put across re-renders.
 */

import { CURATED_ACTIONS, type ActionTag, type CuratedAction } from './actions';

// Keywords per tag. Kept intentionally short — false positives are
// worse than misses, because a mismatched suggestion reads as the app
// not paying attention. Add carefully.
const TAG_KEYWORDS: Record<ActionTag, readonly string[]> = {
  attention: ['present', 'notice', 'observe', 'attention', 'aware', 'mindful'],
  body: [
    'fit',
    'health',
    'body',
    'strength',
    'strong',
    'walk',
    'run',
    'lift',
    'gym',
    'muscle',
    'stretch',
  ],
  craft: [
    'craft',
    'skill',
    'practice',
    'art',
    'music',
    'write',
    'writing',
    'build',
    'maker',
    'make',
  ],
  family: [
    'kid',
    'kids',
    'child',
    'children',
    'daughter',
    'son',
    'father',
    'mother',
    'parent',
    'wife',
    'husband',
    'partner',
    'family',
  ],
  finances: ['money', 'save', 'saving', 'financial', 'budget', 'debt', 'wealth'],
  home: ['home', 'house', 'kitchen', 'garden', 'plant', 'space', 'nest'],
  identity: [
    'trust',
    'integrity',
    'kind',
    'brave',
    'honest',
    'reliable',
    'present',
    'man',
    'woman',
    'father',
    'mother',
    'partner',
  ],
  learning: ['learn', 'study', 'read', 'book', 'language', 'course'],
  nature: [
    'nature',
    'outside',
    'outdoor',
    'water',
    'mountain',
    'forest',
    'sea',
    'ocean',
    'sky',
    'trail',
  ],
  relationship: [
    'friend',
    'friendship',
    'people',
    'connect',
    'community',
    'neighbor',
    'call',
    'reach',
  ],
  reset: ['calm', 'reset', 'clear', 'still', 'quiet', 'rest', 'breathe'],
  work: ['work', 'career', 'business', 'ship', 'company', 'startup', 'client', 'project'],
};

const tokenize = (s: string): string[] =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1);

export const tagsForWaypoint = (input: { label: string; detail?: string | null }): ActionTag[] => {
  const words = new Set(tokenize(`${input.label} ${input.detail ?? ''}`));
  const tags: ActionTag[] = [];
  for (const [tag, keywords] of Object.entries(TAG_KEYWORDS) as [ActionTag, readonly string[]][]) {
    if (keywords.some((k) => words.has(k))) tags.push(tag);
  }
  return tags;
};

// Deterministic 32-bit hash of a string. Standard FNV-1a. Used only to
// index into the daily pool — no cryptographic properties needed, and
// keeping the whole selection pure lets tests pin the output.
const hashString = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    // Multiply by the FNV prime, keep to 32-bit range.
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
};

export type SuggestInput = {
  waypoints: readonly { label: string; detail?: string | null }[];
  todayIsoDate: string;
  recentActionIds?: readonly string[];
};

/**
 * Pick a curated action for today. Bias by tags derived from the
 * waypoints; avoid anything the user has recently seen; fall back to
 * the full library if the bias empties the pool.
 */
export const suggestForToday = (input: SuggestInput): CuratedAction => {
  if (CURATED_ACTIONS.length === 0) throw new Error('curated library is empty');
  const recent = new Set(input.recentActionIds ?? []);
  const preferred = new Set(input.waypoints.flatMap(tagsForWaypoint));
  const preferredPool = CURATED_ACTIONS.filter(
    (a) => a.tags.some((t) => preferred.has(t)) && !recent.has(a.id),
  );
  const anyFresh = CURATED_ACTIONS.filter((a) => !recent.has(a.id));
  const pool =
    preferredPool.length > 0 ? preferredPool : anyFresh.length > 0 ? anyFresh : CURATED_ACTIONS;
  const seed = hashString(input.todayIsoDate);
  const pick = pool[seed % pool.length];
  if (!pick) throw new Error('unreachable: non-empty pool returned no pick');
  return pick;
};
