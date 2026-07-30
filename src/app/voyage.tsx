import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JourneyMap, type MapWaypoint } from '@/components/JourneyMap';
import { openDb } from '@/lib/db';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * The Voyage screen — DESIGN §6, §10.5.
 *
 * A full-bleed nautical chart of the user's voyage AND the place
 * where waypoints are managed. One screen, both jobs: the map is the
 * hero, waypoint controls sit quietly around it.
 *
 * Reached in two ways:
 * 1. Post-onboarding (`?from=onboarding`), as the visual payoff and
 *    the teaching moment for the destination → waypoints → path model.
 *    Continue button routes to home via `router.replace('/')` so back
 *    doesn't drop the user back into onboarding.
 * 2. Home nav's Voyage tab (pushed onto the stack) — Back returns to
 *    home. Same screen, just no `from=onboarding` param.
 *
 * Empty-state (no waypoints) surfaces a warm invitation to add the
 * first waypoint inline, rather than rendering a broken two-dot map.
 */

export default function Voyage() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const { width, height } = useWindowDimensions();
  const [northStar, setNorthStar] = useState<string | null>(null);
  const [waypoints, setWaypoints] = useState<MapWaypoint[]>([]);
  const [ready, setReady] = useState(false);

  const params = useLocalSearchParams<{ from?: string }>();
  const fromOnboarding = params.from === 'onboarding';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const db = await openDb();
      const ns = await db.northStar.getActive();
      const wps = await db.waypoints.list({ activeOnly: true });
      if (cancelled) return;
      setNorthStar(ns?.text ?? null);
      setWaypoints(wps.map((w) => ({ id: w.id, label: w.label })));
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const advance = () => {
    if (fromOnboarding) {
      router.replace('/');
    } else {
      router.back();
    }
  };

  const goSetWaypoints = () => {
    router.replace('/chart');
  };

  if (!loaded || !ready) return <SafeAreaView style={styles.screen} />;

  const showMap = northStar !== null && waypoints.length > 0;

  // Available drawing area for the map — the full screen inside safe
  // area with a small bottom reserve for the Continue action.
  const mapHeight = height - 128;

  return (
    <View style={styles.screen}>
      {showMap ? (
        <JourneyMap northStar={northStar} waypoints={waypoints} width={width} height={mapHeight} />
      ) : (
        <SafeAreaView style={styles.emptyWrap}>
          <View style={styles.emptyBody}>
            <Text style={styles.emptyTitle}>Your journey starts as soon as you name a mark.</Text>
            <Text style={styles.emptyHelp}>
              Add a waypoint or two on the Chart — the route will draw itself.
            </Text>
            <Pressable
              onPress={goSetWaypoints}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
            >
              <Text style={styles.primaryLabel}>Go to the Chart</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      )}

      {showMap ? (
        <SafeAreaView style={styles.footer} edges={['bottom']}>
          <Pressable
            onPress={advance}
            style={({ pressed }) => [styles.continue, pressed && styles.pressed]}
          >
            <Text style={styles.continueLabel}>
              {fromOnboarding ? 'Continue to the Helm' : 'Back'}
            </Text>
          </Pressable>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sand[100],
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: spacing.s5,
  },
  continue: {
    paddingHorizontal: spacing.s6,
    paddingVertical: spacing.s3,
  },
  continueLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  pressed: {
    opacity: 0.7,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.gutter,
  },
  emptyBody: {
    gap: spacing.s6,
  },
  emptyTitle: {
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  emptyHelp: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  primary: {
    marginTop: spacing.s4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.s6,
    paddingVertical: spacing.s4,
    borderRadius: radii.pill,
    backgroundColor: colors.sun[500],
  },
  primaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
});
