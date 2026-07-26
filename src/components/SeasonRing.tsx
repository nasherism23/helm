import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { currentSeasonOrdinal, type Season } from '@/lib/seasons';
import { accents, colors, typography } from '@/theme/tokens';

import { computeRingGeometry, type Tick } from './seasonRingGeometry';

/**
 * The signature element. See DESIGN §4.
 *
 * A compass bezel where every tick is one instance of the current season
 * across the expected span — lived ticks solid, remaining hollow, the
 * one you are living in brass. Two engraved brass hairline rings frame
 * the tick band (outer bezel + inner bezel), and every tenth tick reads
 * heavier as a decade marker so the eye can count without effort. The
 * current-season tick is brass, weight-and-length doubled, with a small
 * brass pip at its inner base — the "you are here" mark.
 *
 * The centre reads `SUMMER 43 / 75` with the ordinal itself in Bodoni
 * (`display` at home scale, `counter` at share-card scale) and the labels
 * in small mono around it. Directly beneath the counter, the North Star
 * text — in `title` at home scale, `display` at share-card scale, capped
 * at two lines so a wrapping star never overflows the ring's visual bounds
 * and bleeds onto the surface beneath.
 *
 * The needle is not drawn here. It lives in `AnimatedNeedle` so its turn
 * runs on the UI thread as an overlay; callers compose the two.
 *
 * The ring never reads the clock itself. Callers pass `now` so the same
 * render is deterministic in tests, screenshots, and share cards.
 */

type Props = {
  birthdate: Date;
  /** Life expectancy in years — the denominator in `SUMMER 43 / 75`. */
  lifeExpectancy: number;
  now: Date;
  /** Rendered beneath the counter. Omitted → no line. */
  northStar?: string;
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

// Geometry expressed as ratios of the ring diameter so the same shape
// reads as engraved instrument work at any size (home 320, share 1080).
const RIM_PADDING_RATIO = 4 / 320;
const OUTER_BEZEL_STROKE_RATIO = 2.5 / 320;
const INNER_BEZEL_STROKE_RATIO = 1 / 320;
// Inner bezel sits just inside the tick length so ticks appear to hang
// from the outer rim and rest against the inner ring — the "engraved
// band" feel.
const INNER_BEZEL_RADIUS_RATIO = 0.82;
// Ticks: bolder than the wireframe version so they read as engraving.
const THIN_TICK_LENGTH_RATIO = 14 / 320;
const THIN_TICK_STROKE_RATIO = 1.6 / 320;
const BRASS_LENGTH_MULTIPLIER = 1.85;
const BRASS_STROKE_MULTIPLIER = 2.2;
// Decade markers (every 10 years since one tick = one year): longer and
// heavier than a thin tick, but not as heavy as the current-season tick.
// They read as year-quantum without competing with the "you are here" mark.
const DECADE_LENGTH_MULTIPLIER = 1.5;
const DECADE_STROKE_MULTIPLIER = 1.6;
// Brass pip at the inner base of the current-season tick — the "you are
// here" dot. Sits just inside the inner bezel so it never touches ticks.
const CURRENT_PIP_RADIUS_RATIO = 4 / 320;
const CURRENT_PIP_INSET_RATIO = 12 / 320;
// Number promotion: the ordinal is the object the whole app exists to show,
// so it takes Bodoni `display` at home scale and Bodoni `counter` at share
// scale. Labels (SUMMER, / 75) stay small mono. Threshold sits halfway
// between the two target sizes (320 and 1080). The North Star face scales
// on the same threshold — `display` at share-card scale, `title` at home
// scale — so a wrapping NS never overflows the ring's visual bounds and
// bleeds onto the surface beneath.
const NUMBER_COUNTER_THRESHOLD = 640;
// North Star kept inside the horizontal safe zone so it never touches the
// tick rim; comfortable at the smaller face used at home scale.
const NORTH_STAR_MAX_WIDTH_RATIO = 0.62;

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
}: Props) {
  const { season, ordinal } = currentSeasonOrdinal(birthdate, now);
  const geometry = computeRingGeometry(ordinal, lifeExpectancy);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - size * RIM_PADDING_RATIO;
  const innerBezelR = outerR * INNER_BEZEL_RADIUS_RATIO;
  const thinLength = size * THIN_TICK_LENGTH_RATIO;
  const thinStroke = size * THIN_TICK_STROKE_RATIO;
  const outerBezelStroke = size * OUTER_BEZEL_STROKE_RATIO;
  const innerBezelStroke = size * INNER_BEZEL_STROKE_RATIO;
  const pipRadius = size * CURRENT_PIP_RADIUS_RATIO;
  const pipInset = size * CURRENT_PIP_INSET_RATIO;

  const numberStyle = size >= NUMBER_COUNTER_THRESHOLD ? typography.counter : typography.display;
  const northStarStyle = size >= NUMBER_COUNTER_THRESHOLD ? typography.display : typography.title;

  const visibleTicks =
    revealCount === undefined
      ? geometry.ticks
      : geometry.ticks.filter((tick) => tick.index < revealCount);

  const currentTick = visibleTicks.find((t) => t.kind === 'current');

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          {/* Engraved outer + inner bezel rings frame the tick band.
              Brass hairline — present enough to structure, quiet enough
              not to compete with the brass current-season tick. */}
          <Circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke={accents.brassHairline}
            strokeWidth={outerBezelStroke}
          />
          <Circle
            cx={cx}
            cy={cy}
            r={innerBezelR}
            fill="none"
            stroke={accents.brassHairline}
            strokeWidth={innerBezelStroke}
          />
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
          {currentTick ? (
            <CurrentSeasonPip
              cx={cx}
              cy={cy}
              innerBezelR={innerBezelR}
              angleDeg={currentTick.angleDeg}
              pipRadius={pipRadius}
              pipInset={pipInset}
            />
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
  // Decade markers: every 10th tick reads heavier so year-quantum is
  // legible at a glance. The ordinal index is 0-based, so index 0 marks
  // the first year and index % 10 === 0 covers the decade edges.
  const isDecade = !isCurrent && tick.index % 10 === 0;

  let length = thinLength;
  let width = thinStroke;
  let stroke: string;
  let opacity = 1;

  if (isCurrent) {
    length = thinLength * BRASS_LENGTH_MULTIPLIER;
    width = thinStroke * BRASS_STROKE_MULTIPLIER;
    stroke = accents.brass;
  } else if (isDecade) {
    length = thinLength * DECADE_LENGTH_MULTIPLIER;
    width = thinStroke * DECADE_STROKE_MULTIPLIER;
    stroke = tick.kind === 'lived' ? colors.instrument.text : colors.instrument.textDim;
    opacity = tick.kind === 'remaining' ? 0.55 : 1;
  } else if (tick.kind === 'lived') {
    stroke = colors.instrument.border;
  } else {
    stroke = colors.instrument.textDim;
    opacity = 0.4;
  }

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

type PipProps = {
  cx: number;
  cy: number;
  innerBezelR: number;
  angleDeg: number;
  pipRadius: number;
  pipInset: number;
};

function CurrentSeasonPip({ cx, cy, innerBezelR, angleDeg, pipRadius, pipInset }: PipProps) {
  // A brass dot just inside the inner bezel, aligned with the current-
  // season tick. Reads as an engraved "you are here" mark rather than
  // decoration. Rendered at the top and rotated into place so the
  // maths stays trivially readable.
  return (
    <Circle
      cx={cx}
      cy={cy - (innerBezelR - pipInset)}
      r={pipRadius}
      fill={accents.brass}
      transform={`rotate(${angleDeg} ${cx} ${cy})`}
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
