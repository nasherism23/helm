// Ambient types for `tokens.colors.js`. Kept in lock-step with the JS
// literal values so consumers in TypeScript keep the same narrow literal
// inference they had when the tables lived in `tokens.ts` directly.
// If a hex changes over there, mirror it here.

export declare const colors: {
  readonly sky: {
    readonly 50: '#F4FBFC';
  };
  readonly foam: {
    readonly 0: '#FFFFFF';
  };
  readonly sea: {
    readonly 100: '#DBF3F2';
    readonly 200: '#A9E4E2';
    readonly 400: '#3FB8B2';
    readonly 600: '#1B8A8F';
  };
  readonly sand: {
    readonly 100: '#FBF6EC';
    readonly 200: '#EFE6D4';
  };
  readonly ink: {
    readonly 500: '#557074';
    readonly 900: '#0E2A2E';
  };
  readonly sun: {
    readonly 300: '#FCC65E';
    readonly 500: '#F4A924';
  };
  readonly coral: {
    readonly 400: '#F2795B';
  };
  readonly drift: {
    readonly 300: '#9FB6B8';
  };
};

export declare const effects: {
  readonly overlay: '#0E2A2EAA';
};
