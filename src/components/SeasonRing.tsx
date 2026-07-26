import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { G, Line } from 'react-native-svg';

import { currentSeasonOrdinal, type Season } from '@/lib/seasons';
import { accents, colors, typography } from '@/theme/tokens';

import { computeRingGeometry, type Tick } from './seasonRingGeometry';

/**
 * The signature element. See DESIGN §4.
 *
 * A compass bezel where every tick is one instance of the current season
 * across the expected span — lived ticks solid, remaining hollow, the
 * one you are living in brass. A needle inside points at the North Star
 * bearing when given. Center reads `SUMMER 43 / 75` with the ordinal
 * itself in Bodoni (display at home scale, counter at share-card scale)
 * and the labels in small mono around it. Directly beneath the counter,
 * the North Star text — in `title` at home scale, `display` at share-card
 * scale, capped at two lines so a wrapping star never overflows the ring's
 * visual bounds and bleeds onto the surface beneath.
 *
 * The ring never reads the clock itself. Callers pass `now` so the same
 * render is deterministic in tests, screenshots, and share cards.
 */

type Props = {
  birthdate: Date;
  /** Life expectancy in years — the denominator in `SUMMER 43 / 75`. */
  lifeExpectancy: number;
  now: Date;
  /** Rendered in `display` beneath the counter. Omitted → no line. */
  northStar?: string;
  /** Degrees, 0 = up, clockwise. Undefined → no needle drawn. */
  bearing?: number;
  /**
   * Extension point for the softer past-expectancy voice (DESIGN §8).
   * When the user has out-lived their expected span and this prop is
   * provided, it renders as a caption under the count. Leaving it empty
   * gives the stark, truthful reading (`SUMMER 92 / 75`) — the default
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
};

const DEFAULT_SIZE = 320;

// Tick geometry as ratios of the ring diameter. The same component renders
// The Helm at ~320px and the share card at ~1080px, and both must read as
// engraved lines — absolute pixel weights would give an anaemic 1px stroke
// at card scale. Brass ticks are 2x the stroke weight and 1.6x the length
// of thin ticks; those ratios stay stable at any size. Values here are this
// component's geometry, not shared vocabulary, so they live inline rather
// than in tokens.
const THIN_TICK_LENGTH_RATIO = 10 / 320;
const THIN_TICK_STROKE_RATIO = 1 / 320;
const BRASS_LENGTH_MULTIPLIER = 1.6;
const BRASS_STROKE_MULTIPLIER = 2;
const RIM_PADDING_RATIO = 4 / 320;
const NEEDLE_TIP_INSET_RATIO = 28 / 320;
// Annular needle: never crosses the centered text stack. Inner radius clears
// the number line's vertical extent (display at home scale, counter at card
// scale) with headroom for the label and North Star beneath.
const NEEDLE_INNER_RATIO = 0.24;
// North Star text is kept inside the horizontal safe zone of the same annulus
// so a horizontal-bearing needle doesn't run through it. Widened from 0.5 → 0.62
// once NS moved to `title` at home scale — the smaller face reads clean at the
// wider inset without touching the tick rim.
const NORTH_STAR_MAX_WIDTH_RATIO = 0.62;
// Number promotion: the ordinal is the object the whole app exists to show,
// so it takes Bodoni display at home-screen scale and Bodoni counter at
// share-card scale. Labels (SUMMER, / 75) stay small mono. Threshold sits
// halfway between the two target sizes (320 and 1080). The North Star face
// scales on the same threshold — display at share-card scale, title at home
// scale — so a wrapping NS never overflows the ring's visual bounds and
// bleeds onto the surface beneath.
const NUMBER_COUNTER_THRESHOLD = 640;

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
  bearing,
  pastExpectancyLabel,
  size = DEFAULT_SIZE,
  revealCount,
  centerStyle,
}: Props) {
  const { season, ordinal } = currentSeasonOrdinal(birthdate, now);
  const geometry = computeRingGeometry(ordinal, lifeExpectancy);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - size * RIM_PADDING_RATIO;
  const thinLength = size * THIN_TICK_LENGTH_RATIO;
  const thinStroke = size * THIN_TICK_STROKE_RATIO;
  const numberStyle = size >= NUMBER_COUNTER_THRESHOLD ? typography.counter : typography.display;
  const northStarStyle = size >= NUMBER_COUNTER_THRESHOLD ? typography.display : typography.title;

  const visibleTicks =
    revealCount === undefined
      ? geometry.ticks
      : geometry.ticks.filter((tick) => tick.index < revealCount);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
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
          {bearing !== undefined ? (
            <Needle cx={cx} cy={cy} outerR={outerR} size={size} bearing={bearing} />
          ) : null}
        </G>
      </Svg>
      <Animated.View style={[styles.centerOverlay, centerStyle]} pointerEvents="none">
        <Text style={[styles.counterLine, { lineHeight: numberStyle.lineHeight }]}>
          <Text style={styles.counterLabel}>{SEASON_LABEL[season]} </Text>
          <Text
            style={{
              color: colors.instrument.text,
              fontFamily: numberStyle.family,
              fontSize: numberStyle.fontSize,
              lineHeight: numberStyle.lineHeight,
            }}
          >
            {ordinal}
          </Text>
          <Text style={styles.counterLabel}> / {lifeExpectancy}</Text>
        </Text>
        {geometry.pastExpectancy && pastExpectancyLabel ? (
          <Text style={styles.bonusLabel}>{pastExpectancyLabel}</Text>
        ) : null}
        {northStar ? (
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[
              styles.northStar,
              {
                fontFamily: northStarStyle.family,
                fontSize: northStarStyle.fontSize,
                lineHeight: northStarStyle.lineHeight,
                maxWidth: size * NORTH_STAR_MAX_WIDTH_RATIO,
              },
            ]}
          >
            {northStar}
          </Text>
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
  const length = isCurrent ? thinLength * BRASS_LENGTH_MULTIPLIER : thinLength;
  const stroke =
    tick.kind === 'current'
      ? accents.brass
      : tick.kind === 'lived'
        ? colors.instrument.border
        : colors.instrument.textDim;
  const opacity = tick.kind === 'remaining' ? 0.4 : 1;
  const width = isCurrent ? thinStroke * BRASS_STROKE_MULTIPLIER : thinStroke;

  return (
    <Line
      x1={cx}
      y1={cy - outerR}
      x2={cx}
      y2={cy - outerR + length}
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={width}
      strokeLinecap="butt"
      transform={`rotate(${tick.angleDeg} ${cx} ${cy})`}
    />
  );
}

type NeedleProps = { cx: number; cy: number; outerR: number; size: number; bearing: number };

function Needle({ cx, cy, outerR, size, bearing }: NeedleProps) {
  const innerY = cy - size * NEEDLE_INNER_RATIO;
  const tipY = cy - (outerR - size * NEEDLE_TIP_INSET_RATIO);
  return (
    <Line
      x1={cx}
      y1={innerY}
      x2={cx}
      y2={tipY}
      stroke={accents.brass}
      strokeWidth={size * THIN_TICK_STROKE_RATIO * BRASS_STROKE_MULTIPLIER}
      strokeLinecap="round"
      transform={`rotate(${bearing} ${cx} ${cy})`}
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
  counterLine: {
    textAlign: 'center',
  },
  counterLabel: {
    color: colors.instrument.text,
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    textTransform: typography.data.textTransform,
  },
  bonusLabel: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    textAlign: 'center',
    marginTop: 4,
  },
  northStar: {
    color: colors.instrument.text,
    textAlign: 'center',
    marginTop: 8,
  },
});
