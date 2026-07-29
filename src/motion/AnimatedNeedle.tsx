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
import Svg, { G, Polygon } from 'react-native-svg';

import { useReducedMotion } from '@/motion/useReducedMotion';
import { colors, motion } from '@/theme/tokens';

/**
 * The needle — DESIGN §4 signature object + §5 "one satisfying moment."
 *
 * Reads like a real compass: a `sun.500` pointer riding the rim from the
 * outside inward, and a shorter `ink.900` counterweight opposite it. Both
 * stop before the center text stack so the ordinal number and the North
 * Star sit in a clean, open middle — no needle crossing them, no hub disc
 * planted on top of the type. The eye still tracks a single directional
 * needle because the two segments are colinear and rotate together.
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
// Center-safe half-height. Both the pointer's inner edge and the
// counterweight's inner edge stop at this radius from the centre so the
// hero number, mono label, and North Star line all render in an
// unobstructed middle — not just the top of the stack. At the home
// ring's 300px, the full stack (hero 46 + label 18 + 2-line NS 60 plus
// gaps) is ~148px, so a half-height of ~74 is the floor; 0.30 gives
// ~90px per side, leaving comfortable air above and below the type.
const SAFE_INNER_RATIO = 0.3;
// The counterweight sits opposite the pointer and is deliberately shorter,
// so the visual weight lands forward and the direction reads at a glance.
// Its outer point is inset from the opposite rim by this much.
const TAIL_OUTER_INSET_RATIO = 0.3;
const NEEDLE_HEAD_HALF_WIDTH_RATIO = 0.028;
const NEEDLE_TAIL_HALF_WIDTH_RATIO = 0.02;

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
  const headInnerY = cy - size * SAFE_INNER_RATIO;
  const tailOuterY = cy + (outerR - size * TAIL_OUTER_INSET_RATIO);
  const tailInnerY = cy + size * SAFE_INNER_RATIO;
  const headHalfW = size * NEEDLE_HEAD_HALF_WIDTH_RATIO;
  const tailHalfW = size * NEEDLE_TAIL_HALF_WIDTH_RATIO;

  const headPoints = [
    `${cx},${tipY}`,
    `${cx - headHalfW},${headInnerY}`,
    `${cx + headHalfW},${headInnerY}`,
  ].join(' ');
  const tailPoints = [
    `${cx},${tailOuterY}`,
    `${cx - tailHalfW},${tailInnerY}`,
    `${cx + tailHalfW},${tailInnerY}`,
  ].join(' ');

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
            <Polygon points={tailPoints} fill={colors.ink[900]} />
            <Polygon points={headPoints} fill={colors.sun[500]} />
          </G>
        </Svg>
      </View>
    </Animated.View>
  );
}
