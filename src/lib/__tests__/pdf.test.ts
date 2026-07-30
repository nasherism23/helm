import { buildLogPdfHtml } from '../pdf';
import type { ExportSnapshot } from '../db/types';

const emptySnapshot: ExportSnapshot = {
  schemaVersion: 1,
  exportedAt: '2026-07-29T12:00:00.000Z',
  profile: null,
  northStars: [],
  waypoints: [],
  degrees: [],
  logEntries: [],
};

const populated: ExportSnapshot = {
  schemaVersion: 1,
  exportedAt: '2026-07-29T12:00:00.000Z',
  profile: {
    birthdate: new Date('1983-07-15T00:00:00.000Z'),
    lifeExpectancy: 80,
    kids: [{ label: 'M', birthdate: new Date('2020-05-01T00:00:00.000Z') }],
    dailyPromptTime: '06:00',
    hasKids: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  northStars: [
    {
      id: 1,
      text: 'Live near water & work on my own things',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      revisedAt: new Date('2026-01-15T00:00:00.000Z'),
    },
  ],
  waypoints: [
    {
      id: 1,
      northStarId: 1,
      label: 'Live near water',
      detail: null,
      sort: 0,
      active: true,
      reachedAt: null,
    },
    {
      id: 2,
      northStarId: 1,
      label: 'Ship my own thing',
      detail: 'One release a quarter',
      sort: 1,
      active: true,
      reachedAt: null,
    },
    {
      id: 3,
      northStarId: 1,
      label: 'Retired dream',
      detail: null,
      sort: 2,
      active: false,
      reachedAt: null,
    },
  ],
  degrees: [],
  logEntries: [
    {
      id: 1,
      entry: 'Started the log today.',
      degreeId: null,
      createdAt: new Date('2026-07-20T09:00:00.000Z'),
    },
    {
      id: 2,
      entry: 'A quieter day. Went for a walk.',
      degreeId: null,
      createdAt: new Date('2026-07-25T18:15:00.000Z'),
    },
  ],
};

describe('buildLogPdfHtml', () => {
  it('renders a valid HTML document with the wordmark and export timestamp', () => {
    const html = buildLogPdfHtml(emptySnapshot, new Date('2026-07-29T12:00:00.000Z'));
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('HELM');
    expect(html).toContain('Saved 2026-07-29');
  });

  it('emits the season counter with the current season label and dynamic ordinal', () => {
    const jul = buildLogPdfHtml(populated, new Date('2026-07-29T12:00:00.000Z'));
    expect(jul).toContain('SUMMER 44 of 80');

    const jan = buildLogPdfHtml(populated, new Date('2027-01-15T12:00:00.000Z'));
    expect(jan).toContain('WINTER');
    expect(jan).not.toContain('SUMMER 44 of 80');
  });

  it('includes the North Star, active waypoints, and log entries newest-first', () => {
    const html = buildLogPdfHtml(populated, new Date('2026-07-29T12:00:00.000Z'));
    expect(html).toContain('Live near water &amp; work on my own things');
    expect(html).toContain('Live near water');
    expect(html).toContain('Ship my own thing');
    expect(html).toContain('One release a quarter');
    expect(html).not.toContain('Retired dream');

    const first = html.indexOf('A quieter day');
    const second = html.indexOf('Started the log');
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(-1);
    expect(first).toBeLessThan(second);
  });

  it('escapes HTML in user-supplied text', () => {
    const withInjection: ExportSnapshot = {
      ...emptySnapshot,
      northStars: [
        {
          id: 1,
          text: '<script>alert("x")</script>',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          revisedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      logEntries: [
        {
          id: 1,
          entry: `A & B < C > D "quote" 'apos'`,
          degreeId: null,
          createdAt: new Date('2026-07-20T09:00:00.000Z'),
        },
      ],
    };
    const html = buildLogPdfHtml(withInjection, new Date('2026-07-29T12:00:00.000Z'));
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(html).toContain('A &amp; B &lt; C &gt; D &quot;quote&quot; &#39;apos&#39;');
  });

  it('renders a friendly empty log when there are no entries', () => {
    const html = buildLogPdfHtml(emptySnapshot, new Date('2026-07-29T12:00:00.000Z'));
    expect(html).toContain('Nothing logged yet');
  });

  it('reports weekends ahead per kid when profile has kids', () => {
    const html = buildLogPdfHtml(populated, new Date('2026-07-29T12:00:00.000Z'));
    expect(html).toContain('Saturdays ahead with M');
  });
});
