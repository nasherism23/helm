// Ambient types for `tokens.colors.js`. Kept in lock-step with the JS
// literal values so consumers in TypeScript keep the same narrow literal
// inference they had when the tables lived in `tokens.ts` directly.
// If a hex changes over there, mirror it here.

export declare const colors: {
  readonly instrument: {
    readonly background: '#0D1822';
    readonly surface: '#152331';
    readonly border: '#26394C';
    readonly glass: '#304E68';
    readonly text: '#ECE7D6';
    readonly textDim: '#A69C88';
    readonly today: '#D6337E';
  };
  readonly paper: {
    readonly background: '#F2EADA';
    readonly rule: '#D4C6A3';
    readonly text: '#1A1811';
    readonly textDim: '#6B5F45';
    readonly today: '#B01C5E';
  };
  readonly sky: {
    readonly 50: '#F4FBFC';
  };
};

export declare const accents: {
  readonly brass: '#D4A83A';
  readonly brassDim: '#927424';
  readonly brassHairline: '#4A3B15';
  readonly fog: '#5B7A8C';
  readonly overlay: '#000000AA';
};
