/**
 * PDF export template — the "Save a readable copy" surface in Settings.
 *
 * A person-readable snapshot of the user's Helm: their North Star, their
 * waypoints, the current season counter with remaining stats, and every
 * captain's log entry. Because it's rendered from HTML through
 * `expo-print`, this file is also a brand surface — the palette, type
 * hierarchy, and voice all match DESIGN §0–3.
 *
 * The JSON backup remains the restore path; this PDF is for reading,
 * printing, and keeping.
 *
 * Fonts: system stacks only. The app's Fraunces/Plus Jakarta/IBM Plex
 * Mono are loaded through `expo-google-fonts` at runtime, but the print
 * pipeline renders offline so we fall back to warm system equivalents.
 */

import { colors } from '@/theme/tokens';

import type { ExportSnapshot, Kid, NorthStar } from './db/types';
import { currentSeasonOrdinal, seasonsRemaining, weekendsWithKid, type Season } from './seasons';

const SEASON_LABEL: Record<Season, string> = {
  spring: 'SPRING',
  summer: 'SUMMER',
  fall: 'FALL',
  winter: 'WINTER',
};

const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const pad2 = (n: number): string => n.toString().padStart(2, '0');

const formatDate = (d: Date): string =>
  `${d.getFullYear().toString().padStart(4, '0')}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const formatDateTime = (d: Date): string =>
  `${formatDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const activeNorthStarOf = (list: NorthStar[]): NorthStar | null => {
  if (list.length === 0) return null;
  return [...list].sort((a, b) => b.revisedAt.getTime() - a.revisedAt.getTime())[0] ?? null;
};

const kidLine = (kid: Kid, now: Date): string => {
  const weekends = weekendsWithKid(kid.birthdate, now);
  return `<li><span class="stat-word">${weekends.toLocaleString()}</span> Saturdays ahead with ${escapeHtml(kid.label)}</li>`;
};

const buildStyles = (): string => `
  @page { margin: 48pt; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: ${colors.sky[50]}; color: ${colors.ink[900]}; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    font-size: 12pt;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { padding: 8pt 4pt 24pt; }
  .header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1pt solid ${colors.sea[200]};
    padding-bottom: 12pt;
    margin-bottom: 28pt;
  }
  .wordmark {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 22pt;
    letter-spacing: 0.16em;
    color: ${colors.ink[900]};
  }
  .exported {
    font-family: "SF Mono", Menlo, Consolas, monospace;
    font-size: 9pt;
    letter-spacing: 0.08em;
    color: ${colors.ink[500]};
    text-transform: uppercase;
  }
  .block { margin: 0 0 28pt; page-break-inside: avoid; }
  .section-eyebrow {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 9pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${colors.ink[500]};
    margin: 0 0 8pt;
  }
  .counter {
    font-family: "SF Mono", Menlo, Consolas, monospace;
    font-size: 14pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${colors.ink[900]};
    margin: 0 0 12pt;
  }
  .stats-list {
    list-style: none;
    margin: 0;
    padding: 0;
    column-count: 2;
    column-gap: 32pt;
  }
  .stats-list li {
    padding: 4pt 0;
    break-inside: avoid;
    color: ${colors.ink[900]};
  }
  .stat-word {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 14pt;
    color: ${colors.sun[500]};
    margin-right: 6pt;
  }
  .north-star-text {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 20pt;
    line-height: 1.35;
    color: ${colors.ink[900]};
    margin: 0;
  }
  .waypoints-list { list-style: none; margin: 0; padding: 0; }
  .waypoints-list li {
    padding: 6pt 0;
    border-top: 0.75pt solid ${colors.sea[100]};
  }
  .waypoints-list li:first-child { border-top: 0; padding-top: 0; }
  .waypoint-label {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 14pt;
    color: ${colors.ink[900]};
  }
  .waypoint-detail {
    display: block;
    color: ${colors.ink[500]};
    font-size: 11pt;
    margin-top: 2pt;
  }
  .entry {
    padding: 10pt 0;
    border-top: 0.75pt solid ${colors.sand[200]};
    page-break-inside: avoid;
  }
  .entry:first-of-type { border-top: 0; padding-top: 0; }
  .entry-date {
    font-family: "SF Mono", Menlo, Consolas, monospace;
    font-size: 9pt;
    letter-spacing: 0.08em;
    color: ${colors.ink[500]};
    margin: 0 0 4pt;
  }
  .entry-body {
    color: ${colors.ink[900]};
    margin: 0;
    white-space: pre-wrap;
  }
  .empty { color: ${colors.ink[500]}; margin: 0; }
  .footer {
    margin-top: 24pt;
    padding-top: 12pt;
    border-top: 1pt solid ${colors.sea[200]};
    font-size: 9pt;
    color: ${colors.ink[500]};
  }
`;

export const buildLogPdfHtml = (snapshot: ExportSnapshot, now: Date = new Date()): string => {
  const profile = snapshot.profile;
  const northStar = activeNorthStarOf(snapshot.northStars);
  const activeWaypoints = snapshot.waypoints.filter((w) => w.active);
  const entries = [...snapshot.logEntries].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );

  let statsBlock = '';
  if (profile) {
    const { season, ordinal } = currentSeasonOrdinal(profile.birthdate, now);
    const remaining = seasonsRemaining(profile.birthdate, profile.lifeExpectancy, now);
    const kidLines = profile.kids.map((k) => kidLine(k, now)).join('\n          ');
    statsBlock = `
      <section class="block stats">
        <p class="section-eyebrow">Where you are</p>
        <p class="counter">${SEASON_LABEL[season]} ${ordinal} of ${profile.lifeExpectancy}</p>
        <ul class="stats-list">
          <li><span class="stat-word">${remaining.summers}</span> summers ahead</li>
          <li><span class="stat-word">${remaining.falls}</span> falls ahead</li>
          <li><span class="stat-word">${remaining.winters}</span> winters ahead</li>
          <li><span class="stat-word">${remaining.springs}</span> springs ahead</li>
          ${kidLines}
        </ul>
      </section>
    `;
  }

  const northStarBlock = northStar
    ? `
      <section class="block north-star">
        <p class="section-eyebrow">North Star</p>
        <p class="north-star-text">${escapeHtml(northStar.text)}</p>
      </section>
    `
    : '';

  const waypointsBlock =
    activeWaypoints.length > 0
      ? `
      <section class="block waypoints">
        <p class="section-eyebrow">Waypoints</p>
        <ul class="waypoints-list">
          ${activeWaypoints
            .map((w) => {
              const detail = w.detail
                ? `<span class="waypoint-detail">${escapeHtml(w.detail)}</span>`
                : '';
              return `<li><span class="waypoint-label">${escapeHtml(w.label)}</span>${detail}</li>`;
            })
            .join('\n          ')}
        </ul>
      </section>
    `
      : '';

  const entriesBlock =
    entries.length > 0
      ? `
      <section class="block log">
        <p class="section-eyebrow">Captain's log</p>
        ${entries
          .map(
            (e) => `
          <article class="entry">
            <p class="entry-date">${escapeHtml(formatDateTime(e.createdAt))}</p>
            <p class="entry-body">${escapeHtml(e.entry)}</p>
          </article>
        `,
          )
          .join('')}
      </section>
    `
      : `
      <section class="block log">
        <p class="section-eyebrow">Captain's log</p>
        <p class="empty">Nothing logged yet. The first entry is usually the hardest one.</p>
      </section>
    `;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Helm</title>
  <style>${buildStyles()}</style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div class="wordmark">HELM</div>
      <div class="exported">Saved ${escapeHtml(formatDateTime(now))}</div>
    </div>
    ${northStarBlock}
    ${statsBlock}
    ${waypointsBlock}
    ${entriesBlock}
    <p class="footer">A readable copy of your log. The complete backup lives in the data export.</p>
  </div>
</body>
</html>`;
};
