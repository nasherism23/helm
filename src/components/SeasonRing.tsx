import { StyleSheet, Text, View } from 'react-native';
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
 * bearing when given. The center reads `SUMMER 43 / 75` in mono, with
 * the North Star text in display beneath.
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
};

const DEFAULT_SIZE = 320;

const TICK_LENGTH_THIN = 10;
const TICK_LENGTH_BRASS = 16;
const STROKE_THIN = 1;
const STROKE_BRASS = 2;
const RIM_PADDING = 4;
const NEEDLE_INSET = 28;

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
}: Props) {
  const { season, ordinal } = currentSeasonOrdinal(birthdate, now);
  const geometry = computeRingGeometry(ordinal, lifeExpectancy);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - RIM_PADDING;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          {geometry.ticks.map((tick) => (
            <RingTick key={tick.index} tick={tick} cx={cx} cy={cy} outerR={outerR} />
          ))}
          {bearing !== undefined ? (
            <Needle cx={cx} cy={cy} outerR={outerR} bearing={bearing} />
          ) : null}
        </G>
      </Svg>
      <View style={styles.centerOverlay} pointerEvents="none">
        <Text style={styles.counter}>
          {SEASON_LABEL[season]} {ordinal} / {lifeExpectancy}
        </Text>
        {geometry.pastExpectancy && pastExpectancyLabel ? (
          <Text style={styles.bonusLabel}>{pastExpectancyLabel}</Text>
        ) : null}
        {northStar ? <Text style={styles.northStar}>{northStar}</Text> : null}
      </View>
    </View>
  );
}

type TickProps = { tick: Tick; cx: number; cy: number; outerR: number };

function RingTick({ tick, cx, cy, outerR }: TickProps) {
  const isCurrent = tick.kind === 'current';
  const length = isCurrent ? TICK_LENGTH_BRASS : TICK_LENGTH_THIN;
  const stroke =
    tick.kind === 'current'
      ? accents.brass
      : tick.kind === 'lived'
        ? colors.instrument.border
        : colors.instrument.textDim;
  const opacity = tick.kind === 'remaining' ? 0.4 : 1;
  const width = isCurrent ? STROKE_BRASS : STROKE_THIN;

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

type NeedleProps = { cx: number; cy: number; outerR: number; bearing: number };

function Needle({ cx, cy, outerR, bearing }: NeedleProps) {
  const tipY = cy - (outerR - NEEDLE_INSET);
  return (
    <Line
      x1={cx}
      y1={cy}
      x2={cx}
      y2={tipY}
      stroke={accents.brass}
      strokeWidth={2}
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
  counter: {
    color: colors.instrument.text,
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    textTransform: typography.data.textTransform,
    textAlign: 'center',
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
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
    textAlign: 'center',
    marginTop: 8,
  },
});
