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

import { useReducedMotion } from '@/motion/useReducedMotion';
import { accents } from '@/theme/tokens';

/**
 * The needle turn — DESIGN §5's "one satisfying moment": spring,
 * overshoots ~4°, settles over ~900ms, single soft haptic. Rendered
 * as an overlay on top of a static SeasonRing so the ring component
 * itself stays reanimated-free.
 *
 * Geometry matches SeasonRing's Needle: inner radius clears the
 * center text stack, tip inset from the rim by the same ratios.
 * The needle is drawn as a plain View (a brass bar) inside an
 * Animated.View that rotates around the ring center. The bar is
 * anchored so rotating around its bottom edge places the pivot at
 * ring center — a cleaner mapping to transform origins than SVG
 * rotate() would give us here.
 */

type Props = {
  size: number;
  /** Degrees, 0 = up, clockwise. */
  bearing: number;
};

const RIM_PADDING_RATIO = 4 / 320;
const NEEDLE_TIP_INSET_RATIO = 28 / 320;
const NEEDLE_INNER_RATIO = 0.24;
const THIN_TICK_STROKE_RATIO = 1 / 320;
const BRASS_STROKE_MULTIPLIER = 2;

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
    // Two-phase turn: a fast timing to the overshoot, then a spring
    // that settles. This gives a more physical "throw and settle" than
    // a single spring, and lets us stamp the haptic at the settled end
    // rather than at first contact.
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

  const outerR = size / 2 - size * RIM_PADDING_RATIO;
  const tipR = outerR - size * NEEDLE_TIP_INSET_RATIO;
  const innerR = size * NEEDLE_INNER_RATIO;
  const barHeight = tipR - innerR;
  const barWidth = size * THIN_TICK_STROKE_RATIO * BRASS_STROKE_MULTIPLIER;

  // Bar anchor: bottom-center of the bar sits at ring center (cx, cy),
  // so rotating around that origin swings the tip while the base stays
  // pinned. Position the bar so its bottom edge is at cy - innerR (i.e.
  // the top of the bar sits at cy - tipR).
  const barLeft = size / 2 - barWidth / 2;
  const barTop = size / 2 - tipR;

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: size / 2 },
      { translateY: size / 2 },
      { rotate: `${angle.value}deg` },
      { translateX: -size / 2 },
      { translateY: -size / 2 },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: size, height: size }, style]}
    >
      <View
        style={{
          position: 'absolute',
          left: barLeft,
          top: barTop,
          width: barWidth,
          height: barHeight,
          backgroundColor: accents.brass,
          borderRadius: barWidth / 2,
        }}
      />
    </Animated.View>
  );
}
