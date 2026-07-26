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

const colors = {
  instrument: {
    background: '#06121F',
    surface: '#0A1828',
    border: '#12283F',
    glass: '#1C3A56',
    text: '#DCE6EC',
    textDim: '#7E96A6',
    today: '#D6337E',
  },
  paper: {
    background: '#F2EADA',
    rule: '#E4D7BE',
    text: '#17202A',
    textDim: '#5A6470',
    today: '#B01C5E',
  },
};

const accents = {
  brass: '#C9A227',
  brassDim: '#8A701C',
  fog: '#5B7A8C',
};

module.exports = { colors, accents };
