// Plain-CommonJS colour tables — the only file in the repo allowed to
// name a raw hex outside `tokens.ts`, and the ESLint no-raw-hex rule
// lists it in its ignore set.
//
// Why this file exists as `.js`: `app.config.ts` is loaded by
// `@expo/require-utils` (locally via `expo config` / `expo start` and
// remotely under EAS Build). That loader transpiles TypeScript to
// CommonJS and evaluates it with Node's built-in `require`. Node's
// CJS resolver only tries `.js`/`.json`/`.node` — so any `require`
// of a sibling `.ts` file fails with "Cannot find module …" even
// with a relative path and a `tsconfig` alias. The loader's
// TypeScript integration only strips types from the entry file, it
// does not install a require hook for imports.
//
// Splitting the hex table into a `.js` module lets both `tokens.ts`
// (via a re-export that re-applies `as const`) and `app.config.ts`
// consume the same source without duplicating hex.
//
// Palette: daylight on open water (DESIGN §0–2). Sea-glass, white,
// warm sand, gold sun. One bright airy world lit by the sun; depth
// comes from light and space, never darkness. The old "instrument
// and paper" tables are gone — this file is the new source of truth.

const colors = {
  // Surfaces — the bright world.
  sky: {
    50: '#F4FBFC', // App ground: near-white with a breath of sky.
  },
  foam: {
    0: '#FFFFFF', // Cards, raised surfaces, sheets.
  },
  sea: {
    100: '#DBF3F2', // Soft turquoise wash, subtle fills, gradient light.
    200: '#A9E4E2', // Inactive ticks, quiet fills, dividers on bright surfaces.
    400: '#3FB8B2', // Turquoise mid — secondary accent, section marks.
    600: '#1B8A8F', // Deep sea-glass — primary interactive, waypoints, strong strokes.
  },
  // Captain's Log surface — warm and light, a quiet cove, not dark.
  sand: {
    100: '#FBF6EC', // Log background.
    200: '#EFE6D4', // Log dividers, entry hairlines.
  },
  // Ink — deep teal-ink, never pure black. Keeps the app feeling warm
  // and watery rather than stark.
  ink: {
    500: '#557074', // Secondary text, labels, metadata.
    900: '#0E2A2E', // Primary text.
  },
  // Accents — spend sparingly. Restraint is the whole game (DESIGN §2 rule 1).
  sun: {
    300: '#FCC65E', // Sun highlight, pressed/active warm state.
    500: '#F4A924', // The sun-gold. Current-season mark, needle, today. The one hero accent.
  },
  coral: {
    400: '#F2795B', // Rare — a single point of "now"/live warmth when gold isn't enough.
  },
  drift: {
    300: '#9FB6B8', // Drift states, skipped days, quiet notices. Muted sea-grey.
  },
};

// Non-palette utility values — kept separate from the semantic palette so
// consumers don't accidentally name a scrim as if it were a colour choice.
// Overlay is the modal/sheet backdrop dim over bright surfaces; 8-digit
// alpha-hex so consumers can token-reference it instead of hand-writing
// `rgba(...)` and leaking colour outside this file.
const effects = {
  overlay: '#0E2A2EAA',
};

module.exports = { colors, effects };
