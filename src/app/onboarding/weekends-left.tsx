import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { Kid } from '@/lib/db/types';
import { weekendsWithKid } from '@/lib/seasons';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { useHelmFonts } from '@/theme/fonts';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 4 — weekends-left reveal.
 *
 * The second true reveal of the onboarding flow. One kid at a time, one
 * hero number per screen: how many Saturdays remain before that kid
 * turns 18. Framed as possibility ahead, not loss (DESIGN §8): the
 * number IS the whole screen.
 *
 * Tap anywhere to advance. Last tap lands on the North Star step.
 *
 * Edge case: kids already 18+ return zero weekends from
 * `weekendsWithKid`. Rather than render a bonus-round variant here
 * (that voice isn't fully written yet — see AGENTS §8), we filter
 * them out of the reveal and skip to the North Star if no kid has
 * any Saturdays ahead. Nothing sad is shown to anyone.
 */

const REVEAL_FADE_MS = 700;

type Reveal = {
  kid: Kid;
  weekends: number;
};

export default function WeekendsLeft() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { loaded } = useHelmFonts();
  const [reveals, setReveals] = useState<Reveal[] | null>(null);
  const [index, setIndex] = useState(0);
  const opacity = useSharedValue(reduced ? 1 : 0);
  const now = useRef(new Date()).current;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const db = await openDb();
      const profile = await db.profile.get();
      const kids = profile?.kids ?? [];
      const filtered: Reveal[] = kids
        .map((kid) => ({ kid, weekends: weekendsWithKid(kid.birthdate, now) }))
        .filter((r) => r.weekends > 0);
      if (cancelled) return;
      if (filtered.length === 0) {
        // No kid has Saturdays ahead (all 18+, or somehow none loaded);
        // skip the screen entirely rather than reveal a zero.
        router.replace('/onboarding/north-star');
        return;
      }
      setReveals(filtered);
    })();
    return () => {
      cancelled = true;
    };
  }, [now, router]);

  useEffect(() => {
    if (reduced) {
      opacity.value = 1;
      return;
    }
    opacity.value = 0;
    opacity.value = withTiming(1, { duration: REVEAL_FADE_MS });
  }, [index, opacity, reduced]);

  const heroStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const current = useMemo(() => reveals?.[index] ?? null, [reveals, index]);

  if (!loaded || !reveals || !current) {
    return <View style={styles.screen} />;
  }

  const advance = () => {
    if (index < reveals.length - 1) {
      setIndex((i) => i + 1);
      return;
    }
    router.replace('/onboarding/north-star');
  };

  return (
    <Pressable style={styles.screen} onPress={advance}>
      <Animated.View style={[styles.center, heroStyle]}>
        <Text style={styles.hero}>{`~${current.weekends}`}</Text>
        <Text style={styles.phrase}>weekends ahead with {current.kid.label}</Text>
      </Animated.View>
      <SafeAreaView pointerEvents="none" style={styles.hintWrap} edges={['bottom']}>
        <Animated.Text style={[styles.hint, heroStyle]}>Tap when you’re ready</Animated.Text>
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
    paddingHorizontal: spacing.hero,
  },
  hero: {
    color: colors.ink[900],
    fontFamily: typography.hero.family,
    fontSize: typography.hero.fontSize,
    lineHeight: typography.hero.lineHeight,
    textAlign: 'center',
    includeFontPadding: false,
  },
  phrase: {
    marginTop: spacing.s6,
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
    textAlign: 'center',
    maxWidth: 480,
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
