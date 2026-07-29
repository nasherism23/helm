import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeasonRing } from '@/components/SeasonRing';
import { buildRevealSchedule } from '@/motion/revealSchedule';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { useHelmFonts } from '@/theme/fonts';
import { colors, motion, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding reveal — DESIGN §5, §6.
 *
 * Full-bleed, no chrome. Ticks draw around the ring one season at a
 * time, accelerating over 2.5s, then the hero number fades up. No
 * dismiss for the first 2.5s; after the number has landed, a tap
 * anywhere advances. Reduced-motion path renders the completed ring
 * and hero number immediately.
 *
 * Inputs are query params from the previous onboarding step; persistence
 * happens after the user has seen this.
 */

const NUMBER_FADE_MS = 900;
const AFTER_TICKS_LEAD_MS = 250;
const HINT_FADE_MS = 500;
const RING_SIZE = 320;

export default function Reveal() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { loaded } = useHelmFonts();

  const params = useLocalSearchParams<{
    birthdate?: string;
    lifeExpectancy?: string;
  }>();
  const birthdate = useMemo(() => {
    const ms = Number(params.birthdate);
    return Number.isFinite(ms) && ms > 0 ? new Date(ms) : null;
  }, [params.birthdate]);
  const validSpan = useMemo(() => {
    const n = Number(params.lifeExpectancy);
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [params.lifeExpectancy]);

  const [ticksDrawn, setTicksDrawn] = useState(reduced && validSpan ? validSpan : 0);
  const [canDismiss, setCanDismiss] = useState(reduced);
  const numberOpacity = useSharedValue(reduced ? 1 : 0);
  const hintOpacity = useSharedValue(reduced ? 1 : 0);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);

  const now = useRef(new Date()).current;

  useEffect(() => {
    if (!loaded || !birthdate || !validSpan || reduced) return;

    const schedule = buildRevealSchedule(validSpan, motion.counterReveal);
    schedule.forEach((t, i) => {
      const id = setTimeout(() => setTicksDrawn(i + 1), t);
      timeouts.current.push(id);
    });
    const numberId = setTimeout(() => {
      numberOpacity.value = withTiming(1, { duration: NUMBER_FADE_MS });
    }, motion.counterReveal + AFTER_TICKS_LEAD_MS);
    const dismissId = setTimeout(
      () => {
        setCanDismiss(true);
        // The hint fades in with the same beat as canDismiss so the
        // affordance appears exactly when the tap becomes real —
        // never during the animation, and never a moment after.
        hintOpacity.value = withTiming(1, { duration: HINT_FADE_MS });
      },
      motion.counterReveal + AFTER_TICKS_LEAD_MS + NUMBER_FADE_MS,
    );
    timeouts.current.push(numberId, dismissId);

    const active = timeouts.current;
    return () => {
      active.forEach(clearTimeout);
      timeouts.current = [];
    };
  }, [loaded, reduced, birthdate, validSpan, numberOpacity, hintOpacity]);

  const centerAnimated = useAnimatedStyle(() => ({ opacity: numberOpacity.value }));
  const hintAnimated = useAnimatedStyle(() => ({ opacity: hintOpacity.value }));

  if (!loaded || !birthdate || !validSpan) {
    return <View style={styles.screen} />;
  }

  const advance = () => {
    if (!canDismiss) return;
    // The has-kids gate runs first: not everyone is a parent, and the
    // add-kids screen presumed they were. Params are threaded through
    // so any onward upsert can preserve the birthdate/lifeExpectancy
    // that the birthdate step just wrote.
    router.replace({
      pathname: '/onboarding/has-kids',
      params: {
        birthdate: String(birthdate.getTime()),
        lifeExpectancy: String(validSpan),
      },
    });
  };

  return (
    <Pressable style={styles.screen} onPress={advance}>
      <View style={styles.center}>
        <SeasonRing
          birthdate={birthdate}
          lifeExpectancy={validSpan}
          now={now}
          size={RING_SIZE}
          revealCount={ticksDrawn}
          centerStyle={centerAnimated}
        />
      </View>
      <SafeAreaView pointerEvents="none" style={styles.hintWrap} edges={['bottom']}>
        <Animated.Text style={[styles.hint, hintAnimated]}>Tap when you’re ready</Animated.Text>
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: spacing.section,
  },
  hint: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
