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
import { colors, motion } from '@/theme/tokens';

/**
 * The needle — DESIGN §4 signature object + §5 "one satisfying moment."
 *
 * Clean, confident, gold-tipped. A `sun.500` pointer with an `ink.900`
 * counterweight so the visual weight lands forward and the "gold tip"
 * reads unmistakably. A small white hub with a thin ink ring and a
 * `sun.500` centre pip is the mechanical pivot — a real instrument
 * detail, restrained enough not to compete with the bright ring.
 *
 * Two-phase turn: a fast throw to a small overshoot, then a spring that
 * settles to the target bearing over ~700ms. A single soft haptic fires
 * only when the spring settles — never at first contact — so the feel
 * matches "catch the wind, settle" rather than "click."
 *
 * Reduced motion snaps the angle to the target with no animation and
 * no haptic (DESIGN §5).
 */

type Props = {
  size: number;
  /** Degrees, 0 = up, clockwise. */
  bearing: number;
};

// Needle geometry as ratios of the ring diameter so the same shape scales
// cleanly from home (320) to share card (1080).
const RIM_PADDING_RATIO = 4 / 320;
const NEEDLE_TIP_INSET_RATIO = 30 / 320;
// The counterweight is shorter than the pointer so the visual weight lands
// forward — this is how real compass needles read directional at a glance.
const NEEDLE_TAIL_RATIO = 0.18;
const NEEDLE_HEAD_HALF_WIDTH_RATIO = 0.028;
const NEEDLE_TAIL_HALF_WIDTH_RATIO = 0.02;
const HUB_OUTER_RATIO = 0.042;
const HUB_INNER_RATIO = 0.016;
const HUB_STROKE_RATIO = 0.006;

const OVERSHOOT_DEG = 4;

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
      { duration: motion.needleTurn * 0.55, easing: Easing.out(Easing.quad) },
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
            {/* Counterweight first so the gold pointer paints on top of
                it at the hub join. */}
            <Polygon points={tailPoints} fill={colors.ink[900]} />
            <Polygon points={headPoints} fill={colors.sun[500]} />
            {/* Hub: white disc with a thin ink ring and a gold centre
                pip. Reads as the mechanical pivot of a real needle
                rather than a bar dropped on top of the compass. */}
            <Circle
              cx={cx}
              cy={cy}
              r={hubR}
              fill={colors.foam[0]}
              stroke={colors.ink[900]}
              strokeWidth={size * HUB_STROKE_RATIO}
            />
            <Circle cx={cx} cy={cy} r={hubInnerR} fill={colors.sun[500]} />
          </G>
        </Svg>
      </View>
    </Animated.View>
  );
}
