/**
 * Design tokens. Single source of truth for every visual constant in the app.
 *
 * Rule: no raw hex or magic sizing lives outside this file. Consumers import
 * named tokens; the ESLint config blocks stray hex literals in .ts/.tsx.
 *
 * The two materials — Instrument and Paper — are modelled as separate
 * palettes, and the exported helpers force a consumer to declare which one
 * they are on before it can name a colour. See DESIGN.md §1 for why the
 * material distinction is load-bearing.
 */

export const colors = {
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
} as const;

export const accents = {
  brass: '#C9A227',
  brassDim: '#8A701C',
  fog: '#5B7A8C',
} as const;

export type Material = keyof typeof colors;
export type InstrumentColor = keyof typeof colors.instrument;
export type PaperColor = keyof typeof colors.paper;
export type ColorFor<M extends Material> = keyof (typeof colors)[M];

export const fontFamily = {
  bodoniRegular: 'BodoniModa_400Regular',
  bodoniMedium: 'BodoniModa_500Medium',
  karlaRegular: 'Karla_400Regular',
  karlaMedium: 'Karla_500Medium',
  karlaSemiBold: 'Karla_600SemiBold',
  plexMonoRegular: 'IBMPlexMono_400Regular',
} as const;

export type FontFamily = (typeof fontFamily)[keyof typeof fontFamily];

export type FontWeight = '400' | '500' | '600';

export type TypeStyle = {
  family: FontFamily;
  weight: FontWeight;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

// Letter-spacing in DESIGN.md is expressed as em fractions; React Native
// takes points. For caption (+0.06em at 13pt) and data (+0.08em at 13pt).
const captionSpacing = 13 * 0.06;
const dataSpacing = 13 * 0.08;

export const typography = {
  counter: {
    family: fontFamily.bodoniRegular,
    weight: '400',
    fontSize: 88,
    lineHeight: 88,
  },
  display: {
    family: fontFamily.bodoniRegular,
    weight: '400',
    fontSize: 40,
    lineHeight: 46,
  },
  title: {
    family: fontFamily.bodoniMedium,
    weight: '500',
    fontSize: 24,
    lineHeight: 32,
  },
  body: {
    family: fontFamily.karlaRegular,
    weight: '400',
    fontSize: 17,
    lineHeight: 26,
  },
  bodyStrong: {
    family: fontFamily.karlaSemiBold,
    weight: '600',
    fontSize: 17,
    lineHeight: 26,
  },
  caption: {
    family: fontFamily.karlaMedium,
    weight: '500',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: captionSpacing,
    textTransform: 'uppercase',
  },
  data: {
    family: fontFamily.plexMonoRegular,
    weight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: dataSpacing,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TypeStyle>;

export type TypeScale = keyof typeof typography;

export const spacing = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s8: 32,
  s10: 40,
  gutter: 24,
  section: 32,
} as const;

export type Spacing = keyof typeof spacing;

export const radii = {
  none: 0,
  input: 2,
  card: 4,
  ring: 9999,
} as const;

export type Radius = keyof typeof radii;

export const motion = {
  pressed: 80,
  screenTransition: 240,
  materialTransition: 400,
  needleTurn: 900,
  counterReveal: 2500,
} as const;

export type MotionDuration = keyof typeof motion;

export const tokens = {
  colors,
  accents,
  fontFamily,
  typography,
  spacing,
  radii,
  motion,
} as const;

export type Tokens = typeof tokens;
