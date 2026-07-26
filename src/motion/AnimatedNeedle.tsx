import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Polygon } from 'react-native-svg';

import { useReducedMotion } from '@/motion/useReducedMotion';
import { accents, colors } from '@/theme/tokens';

/**
 * The needle — DESIGN §4 signature object + §5 "one satisfying moment."
 *
 * A real marine-instrument needle silhouette rather than a bar: tapered
 * brass head, dark counterweight tail, sea.800 hub with a brass bezel
 * and a small brass centre pip. Rendered as SVG inside a reanimated
 * `Animated.View`; the whole SVG rotates as a single View so the turn
 * runs on the UI thread without redrawing paths.
 *
 * Two-phase turn: a fast timing to a ~4° overshoot, then a spring that
 * settles to the target bearing over ~900ms total. A single soft haptic
 * fires only when the spring settles — never at first contact — so the
 * feel matches "throw, settle" rather than "click."
 *
 * Reduced motion snaps the angle to the target with no animation and
 * no haptic (DESIGN §5).
 */

type Props = {
  size: number;
  /** Degrees, 0 = up, clockwise. */
  bearing: number;
};

// Needle geometry as ratios of the ring diameter so the same shape reads
// as engraved instrument work at any size (home 320px, share card 1080px).
const RIM_PADDING_RATIO = 4 / 320;
const NEEDLE_TIP_INSET_RATIO = 30 / 320;
// The counterweight is shorter than the pointer so the visual weight lands
// forward — this is how real compass needles read directional at a glance.
const NEEDLE_TAIL_RATIO = 0.18;
const NEEDLE_HEAD_HALF_WIDTH_RATIO = 0.028;
const NEEDLE_TAIL_HALF_WIDTH_RATIO = 0.02;
const HUB_OUTER_RATIO = 0.042;
const HUB_INNER_RATIO = 0.016;

const OVERSHOOT_DEG = 4;
const TURN_MS = 900;

export function AnimatedNeedle({ size, bearing }: Props) {
  const reduced = useReducedMotion();
  const angle = useSharedValue(bearing);

  useEffect(() => {
    if (reduced) {
      angle.value = bearing;
      return;
    }
    const start = angle.value;
    const delta = bearing - start;
    if (Math.abs(delta) < 0.01) return;
    const overshoot = start + delta + Math.sign(delta) * OVERSHOOT_DEG;
    // Two-phase turn: throw to the overshoot, then spring back so the
    // haptic can be stamped at the settled end rather than at first
    // contact — the "click" feel we're explicitly avoiding.
    angle.value = withTiming(
      overshoot,
      { duration: TURN_MS * 0.55, easing: Easing.out(Easing.quad) },
      (finished) => {
        if (!finished) return;
        angle.value = withSpring(bearing, { damping: 12, stiffness: 120, mass: 0.9 }, (settled) => {
          if (settled) runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Soft);
        });
      },
    );
  }, [angle, bearing, reduced]);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - size * RIM_PADDING_RATIO;
  const tipY = cy - (outerR - size * NEEDLE_TIP_INSET_RATIO);
  const tailY = cy + size * NEEDLE_TAIL_RATIO;
  const hubR = size * HUB_OUTER_RATIO;
  const hubInnerR = size * HUB_INNER_RATIO;
  const headHalfW = size * NEEDLE_HEAD_HALF_WIDTH_RATIO;
  const tailHalfW = size * NEEDLE_TAIL_HALF_WIDTH_RATIO;

  const headPoints = [`${cx},${tipY}`, `${cx - headHalfW},${cy}`, `${cx + headHalfW},${cy}`].join(
    ' ',
  );
  const tailPoints = [`${cx},${tailY}`, `${cx - tailHalfW},${cy}`, `${cx + tailHalfW},${cy}`].join(
    ' ',
  );

  const rotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.value}deg` }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: size, height: size }, rotateStyle]}
    >
      <View style={StyleSheet.absoluteFill}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <G>
            {/* Counterweight first so the brass head paints on top of it
                at the hub join. */}
            <Polygon points={tailPoints} fill={accents.brassDim} />
            <Polygon points={headPoints} fill={accents.brass} />
            {/* Hub: dark disc with a brass bezel + brass centre pip.
                Reads as the mechanical pivot of a real needle rather
                than a bar dropped on top of the compass. */}
            <Circle
              cx={cx}
              cy={cy}
              r={hubR}
              fill={colors.instrument.surface}
              stroke={accents.brass}
              strokeWidth={size * 0.006}
            />
            <Circle cx={cx} cy={cy} r={hubInnerR} fill={accents.brass} />
          </G>
        </Svg>
      </View>
    </Animated.View>
  );
}
