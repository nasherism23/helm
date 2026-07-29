import { forwardRef, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { SeasonRing } from '@/components/SeasonRing';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { colors, motion, spacing, typography } from '@/theme/tokens';

/**
 * The share card, laid out at the exact output pixel size — DESIGN §6.
 *
 * 1080×1350. A bright sky.50→sea.100 sun-on-water gradient carries the
 * ground; the season ring lands as an object, large enough to read as
 * itself rather than an ornament, with the hero ordinal, the mono
 * `SUMMER 43 of 75` label, and the North Star line in Fraunces all
 * inside the ring per §4. A small `HELM` wordmark sits at the bottom.
 *
 * Rendered at true size so react-native-view-shot captures a native
 * 1080×1350 raster. The share screen scales the visible preview down
 * with a `transform: [{scale}]` so the user sees a fitted card without
 * the export losing any pixels. Nothing here reads below 24px (survives
 * thumbnails), no hairline is thinner than 2px (survives compression),
 * the palette is high contrast on the light ground per §6.
 *
 * Entrance animation (DESIGN §11.9): when `assembleOnMount` is set,
 * the card settles in in three short beats — ring fades in, then the
 * ordinal + label rise and fade up, then the North Star follows. Total
 * under a second so it never delays interaction. `skipAssemble` (used
 * around capture) snaps everything to final state so the exported PNG
 * never catches a mid-fade frame. Reduced motion renders static.
 */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
export const SHARE_CARD_RING_SIZE = 900;

// Beat duration + stagger for the assemble sequence. Reuses the shared
// screen-transition token so nothing here needs its own motion budget.
const BEAT_MS = motion.screenTransition;
const STAGGER_MS = 200;
const CENTER_RISE_PX = 6;
const NORTH_STAR_RISE_PX = 4;

type Props = {
  birthdate: Date;
  lifeExpectancy: number;
  now: Date;
  northStar: string | null;
  /** When true, the three-beat entrance plays on mount. */
  assembleOnMount?: boolean;
  /** Flip to true right before capture to snap the animation to final. */
  skipAssemble?: boolean;
};

export const ShareCard = forwardRef<View, Props>(function ShareCard(
  { birthdate, lifeExpectancy, now, northStar, assembleOnMount, skipAssemble },
  ref,
) {
  const reduced = useReducedMotion();
  const shouldAnimate = !!assembleOnMount && !reduced;

  const ringOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const centerOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const centerTranslate = useSharedValue(shouldAnimate ? CENTER_RISE_PX : 0);
  const northStarOpacity = useSharedValue(shouldAnimate ? 0 : 1);
  const northStarTranslate = useSharedValue(shouldAnimate ? NORTH_STAR_RISE_PX : 0);

  useEffect(() => {
    if (!shouldAnimate) return;
    ringOpacity.value = withTiming(1, { duration: BEAT_MS });
    centerOpacity.value = withDelay(STAGGER_MS, withTiming(1, { duration: BEAT_MS }));
    centerTranslate.value = withDelay(STAGGER_MS, withTiming(0, { duration: BEAT_MS }));
    northStarOpacity.value = withDelay(STAGGER_MS * 2, withTiming(1, { duration: BEAT_MS }));
    northStarTranslate.value = withDelay(STAGGER_MS * 2, withTiming(0, { duration: BEAT_MS }));
  }, [
    shouldAnimate,
    ringOpacity,
    centerOpacity,
    centerTranslate,
    northStarOpacity,
    northStarTranslate,
  ]);

  useEffect(() => {
    if (!skipAssemble) return;
    // Cancel any in-flight beats and land at final state so a fast
    // tap on capture doesn't freeze a partial frame into the PNG.
    // Assigning a shared value overrides an active withTiming.
    ringOpacity.value = 1;
    centerOpacity.value = 1;
    centerTranslate.value = 0;
    northStarOpacity.value = 1;
    northStarTranslate.value = 0;
  }, [
    skipAssemble,
    ringOpacity,
    centerOpacity,
    centerTranslate,
    northStarOpacity,
    northStarTranslate,
  ]);

  const ringWrapAnimated = useAnimatedStyle(() => ({ opacity: ringOpacity.value }));
  const centerAnimated = useAnimatedStyle(() => ({
    opacity: centerOpacity.value,
    transform: [{ translateY: centerTranslate.value }],
  }));
  const northStarAnimated = useAnimatedStyle(() => ({
    opacity: northStarOpacity.value,
    transform: [{ translateY: northStarTranslate.value }],
  }));

  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      {/* Sun-on-water ground gradient. Painted as an absolutely-positioned
          SVG rather than a native gradient view so it captures cleanly
          through view-shot on both platforms without a new dependency. */}
      <Svg style={StyleSheet.absoluteFill} width={SHARE_CARD_WIDTH} height={SHARE_CARD_HEIGHT}>
        <Defs>
          <LinearGradient id="share-ground" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.sky[50]} />
            <Stop offset="1" stopColor={colors.sea[100]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#share-ground)" />
      </Svg>

      <Animated.View style={[styles.ringWrap, ringWrapAnimated]}>
        <SeasonRing
          birthdate={birthdate}
          lifeExpectancy={lifeExpectancy}
          now={now}
          size={SHARE_CARD_RING_SIZE}
          centerStyle={centerAnimated}
          northStarStyle={northStarAnimated}
          {...(northStar ? { northStar } : {})}
        />
      </Animated.View>

      <Text style={styles.wordmark}>HELM</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 96,
    paddingHorizontal: 60,
  },
  ringWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.section,
  },
  wordmark: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: 32 * 0.16,
    textTransform: 'uppercase',
  },
});
