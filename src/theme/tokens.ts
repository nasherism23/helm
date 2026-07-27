/**
 * Design tokens. Single source of truth for every visual constant in the app.
 *
 * Rule: no raw hex or magic sizing lives outside this file. Consumers import
 * named tokens; the ESLint config blocks stray hex literals in .ts/.tsx.
 *
 * Palette: daylight on open water — one bright airy world lit by the sun
 * (DESIGN §0–2). The old "instrument in a dark cabin / paper log" material
 * split is gone; screens name their surfaces from the shared bright palette.
 *
 * The raw hex tables live in a sibling `.js` module because `app.config.js`
 * is loaded by Expo's config runtime, which can't `require` a `.ts` file.
 * See `tokens.colors.js` for the full rationale. Re-declaring with `as const`
 * here restores the narrow literal types the rest of the app relies on.
 */

import { colors, effects } from './tokens.colors';
export { colors, effects };

export const fontFamily = {
  frauncesRegular: 'Fraunces_400Regular',
  frauncesMedium: 'Fraunces_500Medium',
  jakartaRegular: 'PlusJakartaSans_400Regular',
  jakartaMedium: 'PlusJakartaSans_500Medium',
  jakartaSemiBold: 'PlusJakartaSans_600SemiBold',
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
// takes points. Caption (+0.04em at 13pt) and data (+0.08em at 13pt).
const captionSpacing = 13 * 0.04;
const dataSpacing = 13 * 0.08;

export const typography = {
  hero: {
    family: fontFamily.frauncesMedium,
    weight: '500',
    fontSize: 96,
    lineHeight: 92,
  },
  display: {
    family: fontFamily.frauncesMedium,
    weight: '500',
    fontSize: 40,
    lineHeight: 46,
  },
  title: {
    family: fontFamily.frauncesMedium,
    weight: '500',
    fontSize: 24,
    lineHeight: 30,
  },
  body: {
    family: fontFamily.jakartaRegular,
    weight: '400',
    fontSize: 17,
    lineHeight: 26,
  },
  bodyStrong: {
    family: fontFamily.jakartaSemiBold,
    weight: '600',
    fontSize: 17,
    lineHeight: 26,
  },
  caption: {
    family: fontFamily.jakartaMedium,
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
  s12: 48,
  s16: 64,
  s20: 80,
  gutter: 24,
  section: 32,
  // "Hero" is the outer breathing room for the app's signature moments —
  // the ring at the top of home, the counter number on the reveal, the
  // North Star input in onboarding. DESIGN §11: air is the premium.
  hero: 56,
} as const;

export type Spacing = keyof typeof spacing;

export const radii = {
  none: 0,
  // Friendly, generous corners per DESIGN §7 — soft, not sharp.
  input: 12,
  card: 16,
  pill: 9999,
  ring: 9999,
} as const;

export type Radius = keyof typeof radii;

export const motion = {
  pressed: 80,
  screenTransition: 240,
  logSettle: 350,
  needleTurn: 700,
  counterReveal: 2500,
} as const;

export type MotionDuration = keyof typeof motion;

export const tokens = {
  colors,
  effects,
  fontFamily,
  typography,
  spacing,
  radii,
  motion,
} as const;

export type Tokens = typeof tokens;
