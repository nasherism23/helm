import { CURATED_ACTIONS } from '../actions';
import { suggestForToday, tagsForWaypoint } from '../match';

describe('tagsForWaypoint', () => {
  it('matches family keywords', () => {
    const tags = tagsForWaypoint({ label: 'Be a father my kids trust', detail: null });
    expect(tags).toEqual(expect.arrayContaining(['family', 'identity']));
  });

  it('matches nature + home for water-oriented waypoints', () => {
    const tags = tagsForWaypoint({ label: 'Live near water', detail: null });
    expect(tags).toEqual(expect.arrayContaining(['nature']));
  });

  it('is case-insensitive', () => {
    const upper = tagsForWaypoint({ label: 'GET IN SHAPE', detail: null });
    const lower = tagsForWaypoint({ label: 'get in shape', detail: null });
    expect(upper).toEqual(lower);
  });

  it('returns [] for waypoints with no matches', () => {
    const tags = tagsForWaypoint({ label: 'zzzz qqqq', detail: null });
    expect(tags).toEqual([]);
  });

  it('reads keywords in the detail', () => {
    const tags = tagsForWaypoint({
      label: 'A goal',
      detail: 'Ship a small business',
    });
    expect(tags).toEqual(expect.arrayContaining(['work']));
  });
});

describe('suggestForToday', () => {
  const today = '2026-07-27';

  it('is deterministic on the date', () => {
    const a = suggestForToday({ waypoints: [], todayIsoDate: today });
    const b = suggestForToday({ waypoints: [], todayIsoDate: today });
    expect(a.id).toBe(b.id);
  });

  it('biases toward preferred tags when the waypoints match', () => {
    // Use a waypoint that matches only `family` + `identity`. We can't
    // pin an exact action — the pool changes as the library grows —
    // but the picked action must carry at least one of those tags.
    const pick = suggestForToday({
      waypoints: [{ label: 'Be a father my kids trust', detail: null }],
      todayIsoDate: today,
    });
    const okTags = new Set(pick.tags);
    expect(okTags.has('family') || okTags.has('identity')).toBe(true);
  });

  it('falls back to any fresh action when no waypoint matches', () => {
    const pick = suggestForToday({
      waypoints: [{ label: 'zzzz qqqq', detail: null }],
      todayIsoDate: today,
    });
    expect(CURATED_ACTIONS.some((a) => a.id === pick.id)).toBe(true);
  });

  it('avoids recent action ids when possible', () => {
    const firstPick = suggestForToday({
      waypoints: [{ label: 'Live near water', detail: null }],
      todayIsoDate: today,
    });
    const nextPick = suggestForToday({
      waypoints: [{ label: 'Live near water', detail: null }],
      todayIsoDate: today,
      recentActionIds: [firstPick.id],
    });
    expect(nextPick.id).not.toBe(firstPick.id);
  });

  it('never crashes on an empty waypoint list', () => {
    expect(() => suggestForToday({ waypoints: [], todayIsoDate: today })).not.toThrow();
  });
});
