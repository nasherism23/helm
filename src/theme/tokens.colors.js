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
// Palette notes — the "instrument in daylight" read (DESIGN §1):
// - `sea.*` warmed toward slate so the field reads as polished metal
//   over deep water, not a generic dark-mode surface.
// - `text` is a warm ivory (higher L, small warm cast) so it lands as
//   engraved numerals, not "grey text on near-black."
// - `border`/`glass` boosted enough to draw structure without shouting
//   — real brass instruments have visible bezels.
// - `paper.*` warmed toward aged chart stock; `ink` shifted from cool
//   gunmetal to warm graphite so it reads like actual ink on paper.
// - `brass` slightly brighter and warmer for confident structural use;
//   `brassHairline` added for engraved bezel lines that need brass
//   presence without the current-season tick's weight.

const colors = {
  instrument: {
    background: '#0D1822',
    surface: '#152331',
    border: '#26394C',
    glass: '#304E68',
    text: '#ECE7D6',
    textDim: '#A69C88',
    today: '#D6337E',
  },
  paper: {
    background: '#F2EADA',
    rule: '#D4C6A3',
    text: '#1A1811',
    textDim: '#6B5F45',
    today: '#B01C5E',
  },
  // First token of the bright-daylight palette from DESIGN.md §1. Landed
  // ahead of the full palette migration so `app.config.js` can name the
  // Android adaptive-icon background instead of hard-coding hex. The rest
  // of `sky`/`sea`/`foam`/`sun`/`ink` arrives with the palette migration.
  sky: {
    50: '#F4FBFC',
  },
};

const accents = {
  brass: '#D4A83A',
  brassDim: '#927424',
  brassHairline: '#4A3B15',
  fog: '#5B7A8C',
  // Modal / sheet backdrop dim over instrument surfaces. Kept 8-digit
  // alpha-hex so consumers can reference it as a token instead of
  // hand-writing `rgba(...)` and leaking colour outside this file.
  overlay: '#000000AA',
};

module.exports = { colors, accents };
