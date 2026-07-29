import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, RadialGradient, Stop } from 'react-native-svg';

import { currentSeasonOrdinal, type Season } from '@/lib/seasons';
import { colors, typography } from '@/theme/tokens';

import { computeRingGeometry, type Tick } from './seasonRingGeometry';

/**
 * The signature element. See DESIGN §4.
 *
 * A bright compass in sunlight — sea-glass and gold on white. One tick
 * per year across the expected span: lived ticks solid `sea.400`, the
 * water behind you; remaining ticks soft `sea.200`, the water ahead;
 * the current season in `sun.500`, heavier and slightly longer — the
 * sun on the water, the *now*. A soft radial lightness behind the
 * ticks (foam warming toward sea) is the one gentle gradient allowed
 * anywhere in the app.
 *
 * At the centre: the ordinal number in `hero`, dominant; below it, the
 * `SUMMER 43 of 75` label in `data`; and the North Star text in `display`
 * beneath — capped at two lines so a wrapping star never overflows the
 * ring's visual bounds and bleeds onto the surface beneath.
 *
 * The needle is not drawn here. It lives in `AnimatedNeedle` so its turn
 * runs on the UI thread as an overlay; callers compose the two.
 *
 * The ring never reads the clock itself. Callers pass `now` so the same
 * render is deterministic in tests, screenshots, and share cards.
 */

type Props = {
  birthdate: Date;
  /** Life expectancy in years — the denominator in `SUMMER 43 of 75`. */
  lifeExpectancy: number;
  now: Date;
  /** Rendered beneath the counter. Omitted → no line. */
  northStar?: string;
  /**
   * Extension point for the softer past-expectancy voice (DESIGN §8).
   * When the user has out-lived their expected span and this prop is
   * provided, it renders as a caption under the count. Leaving it empty
   * gives the stark, truthful reading (`SUMMER 92 of 75`) — the default
   * until product copy for the bonus-round variant is written.
   */
  pastExpectancyLabel?: string;
  /** Ring diameter in px. */
  size?: number;
  /**
   * Reveal gate. When set, only ticks with `index < revealCount` render;
   * omit for the full static ring. The counter reveal animates this from
   * 0 up to `span`. See DESIGN §5.
   */
  revealCount?: number;
  /**
   * Style applied to the center text overlay. The overlay is a reanimated
   * `Animated.View`, so callers can pass a `useAnimatedStyle` output here
   * to drive the payoff fade on the UI thread without re-rendering the
   * SVG ticks. Static callers omit this and the overlay renders as-is.
   */
  centerStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
  /**
   * Optional animated style layered onto the North Star line only, so a
   * caller can stagger the NS entrance separately from the ordinal
   * without restructuring the center stack. Sibling to `centerStyle`.
   */
  northStarStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
};

const DEFAULT_SIZE = 320;

// Geometry expressed as ratios of the ring diameter so the same shape
// scales cleanly from home (320) to share card (1080).
const RIM_PADDING_RATIO = 4 / 320;
const THIN_TICK_LENGTH_RATIO = 14 / 320;
const THIN_TICK_STROKE_RATIO = 1.6 / 320;
// The current-season tick: sun.500, clearly heavier and slightly longer
// than a rim tick per DESIGN §4. Restrained multipliers — this is a
// bright mark on a bright ground, not a shouting brass slash.
const CURRENT_LENGTH_MULTIPLIER = 1.5;
const CURRENT_STROKE_MULTIPLIER = 2.5;
// Number promotion: the ordinal is the object the whole app exists to
// show, so it takes `hero` at share-card scale and `display` at home
// scale. The North Star face scales on the same threshold — `display`
// at share-card scale, `title` at home scale — so a wrapping NS never
// overflows the ring's visual bounds and bleeds onto the surface beneath.
const HERO_SIZE_THRESHOLD = 640;
// North Star kept inside the horizontal safe zone so it never touches the
// tick rim.
const NORTH_STAR_MAX_WIDTH_RATIO = 0.62;
// Allow up to two lines, then shrink to fit. Floor set high enough that
// even at the smallest scale the NS still reads as body copy, not
// footnote — a long dream is still worth reading.
const NORTH_STAR_MAX_LINES = 2;
const NORTH_STAR_MIN_SCALE = 0.55;

const SEASON_LABEL: Record<Season, string> = {
  spring: 'SPRING',
  summer: 'SUMMER',
  fall: 'FALL',
  winter: 'WINTER',
};

export function SeasonRing({
  birthdate,
  lifeExpectancy,
  now,
  northStar,
  pastExpectancyLabel,
  size = DEFAULT_SIZE,
  revealCount,
  centerStyle,
  northStarStyle,
}: Props) {
  const { season, ordinal } = currentSeasonOrdinal(birthdate, now);
  const geometry = computeRingGeometry(ordinal, lifeExpectancy);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - size * RIM_PADDING_RATIO;
  const thinLength = size * THIN_TICK_LENGTH_RATIO;
  const thinStroke = size * THIN_TICK_STROKE_RATIO;

  const numberStyle = size >= HERO_SIZE_THRESHOLD ? typography.hero : typography.display;
  const northStarFace = size >= HERO_SIZE_THRESHOLD ? typography.display : typography.title;
  const labelStyle = size >= HERO_SIZE_THRESHOLD ? styles.labelLarge : styles.label;

  const visibleTicks =
    revealCount === undefined
      ? geometry.ticks
      : geometry.ticks.filter((tick) => tick.index < revealCount);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          {/* Sun on water. DESIGN §4 explicitly permits this one radial
              lightness behind the ring — nowhere else in the app. */}
          <RadialGradient id="ring-sun" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor={colors.foam[0]} stopOpacity="1" />
            <Stop offset="100%" stopColor={colors.sea[100]} stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={size / 2} fill="url(#ring-sun)" />
        <G>
          {visibleTicks.map((tick) => (
            <RingTick
              key={tick.index}
              tick={tick}
              cx={cx}
              cy={cy}
              outerR={outerR}
              thinLength={thinLength}
              thinStroke={thinStroke}
            />
          ))}
        </G>
      </Svg>
      <Animated.View style={[styles.centerOverlay, centerStyle]} pointerEvents="none">
        <Text
          style={[
            {
              color: colors.ink[900],
              fontFamily: numberStyle.family,
              fontSize: numberStyle.fontSize,
              lineHeight: numberStyle.lineHeight,
            },
            styles.hero,
          ]}
        >
          {ordinal}
        </Text>
        <Text style={labelStyle}>
          {SEASON_LABEL[season]} {ordinal} of {lifeExpectancy}
        </Text>
        {geometry.pastExpectancy && pastExpectancyLabel ? (
          <Text style={styles.bonusLabel}>{pastExpectancyLabel}</Text>
        ) : null}
        {northStar ? (
          <Animated.View style={northStarStyle}>
            <Text
              numberOfLines={NORTH_STAR_MAX_LINES}
              adjustsFontSizeToFit
              minimumFontScale={NORTH_STAR_MIN_SCALE}
              ellipsizeMode="tail"
              style={[
                styles.northStar,
                {
                  fontFamily: northStarFace.family,
                  fontSize: northStarFace.fontSize,
                  lineHeight: northStarFace.lineHeight,
                  maxWidth: size * NORTH_STAR_MAX_WIDTH_RATIO,
                  // Cap the fit-zone height to two lines of the chosen
                  // face. Without this, adjustsFontSizeToFit only bounds
                  // by width — a long NS at 24pt was rendering two lines
                  // whose descenders bled into the needle tail's inner
                  // edge (DESIGN §4, needle SAFE_INNER_RATIO). Bounding
                  // height too keeps the whole centre stack clear of
                  // the tail even for the longest star.
                  maxHeight: northStarFace.lineHeight * NORTH_STAR_MAX_LINES,
                },
              ]}
            >
              {northStar}
            </Text>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

type TickProps = {
  tick: Tick;
  cx: number;
  cy: number;
  outerR: number;
  thinLength: number;
  thinStroke: number;
};

function RingTick({ tick, cx, cy, outerR, thinLength, thinStroke }: TickProps) {
  const isCurrent = tick.kind === 'current';

  let length = thinLength;
  let width = thinStroke;
  let stroke: string;

  if (isCurrent) {
    length = thinLength * CURRENT_LENGTH_MULTIPLIER;
    width = thinStroke * CURRENT_STROKE_MULTIPLIER;
    stroke = colors.sun[500];
  } else if (tick.kind === 'lived') {
    stroke = colors.sea[400];
  } else {
    stroke = colors.sea[200];
  }

  return (
    <Line
      x1={cx}
      y1={cy - outerR}
      x2={cx}
      y2={cy - outerR + length}
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap={isCurrent ? 'round' : 'butt'}
      transform={`rotate(${tick.angleDeg} ${cx} ${cy})`}
    />
  );
}

const styles = StyleSheet.create({
  centerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  hero: {
    textAlign: 'center',
    includeFontPadding: false,
  },
  label: {
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    textTransform: typography.data.textTransform,
    textAlign: 'center',
    marginTop: 8,
  },
  // Share-card scale: the mono label needs presence so it doesn't get
  // lost under a 96pt hero number.
  labelLarge: {
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 20 * 0.08,
    textTransform: typography.data.textTransform,
    textAlign: 'center',
    marginTop: 16,
  },
  bonusLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    textAlign: 'center',
    marginTop: 4,
  },
  northStar: {
    color: colors.ink[900],
    textAlign: 'center',
    // Trimmed from 16 → 12 to give the whole stack a little more room
    // above the needle tail; combined with the height cap above, the
    // descenders of a long two-line star now clear the tail cleanly.
    marginTop: 12,
  },
});
