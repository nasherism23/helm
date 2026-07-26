// Ambient types for `tokens.colors.js`. Kept in lock-step with the JS
// literal values so consumers in TypeScript keep the same narrow literal
// inference they had when the tables lived in `tokens.ts` directly.
// If a hex changes over there, mirror it here.

export declare const colors: {
  readonly instrument: {
    readonly background: '#06121F';
    readonly surface: '#0A1828';
    readonly border: '#12283F';
    readonly glass: '#1C3A56';
    readonly text: '#DCE6EC';
    readonly textDim: '#7E96A6';
    readonly today: '#D6337E';
  };
  readonly paper: {
    readonly background: '#F2EADA';
    readonly rule: '#E4D7BE';
    readonly text: '#17202A';
    readonly textDim: '#5A6470';
    readonly today: '#B01C5E';
  };
};

export declare const accents: {
  readonly brass: '#C9A227';
  readonly brassDim: '#8A701C';
  readonly fog: '#5B7A8C';
};
