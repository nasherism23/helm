import { Link, Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeasonRing } from '@/components/SeasonRing';
import { CURATED_ACTIONS, findAction, type CuratedAction } from '@/lib/curated/actions';
import { suggestForToday, tagsForWaypoint } from '@/lib/curated/match';
import { openDb } from '@/lib/db';
import type { Degree, NorthStar, Profile, Waypoint } from '@/lib/db/types';
import { lastCompletedFromDegrees, refreshSchedule } from '@/lib/notifications/scheduler';
import { todayIsoDate } from '@/lib/today';
import { AnimatedNeedle } from '@/motion/AnimatedNeedle';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { useHelmFonts } from '@/theme/fonts';
import { colors, motion, radii, spacing, typography } from '@/theme/tokens';

/**
 * The Helm — home. DESIGN §6.
 *
 * The ring is the single hero, upper two-thirds. Below, a clean white
 * card carries today's One Degree in `bodyStrong` with one sun-gold
 * primary action — the daily catch-the-wind moment (§5). The nav row
 * sits quietly beneath; no tab bar competes with the ring.
 *
 * When today's degree is unset, home surfaces a curated suggestion so
 * the "One Degree" is never an empty box: the app shows the best-fit
 * action for the user's waypoints + today's date, with three next
 * steps — `Use this`, `Pick another` (opens the curated library
 * sheet), or `Write your own` (falls back to the manual composer).
 * The paid First Mate will layer AI generation over the same shape and
 * fall back to the curated pool when the API is unreachable.
 */

const RING_SIZE = 300;
const BEARING_STEP_DEG = 24;
// Subtle one-time settle for the Today card on first arrival — DESIGN
// §11.9. Small rise, single beat, never replays on state changes so a
// daily-seen surface never feels animated after the first viewing.
const CARD_RISE_PX = 6;

type HomeState = {
  profile: Profile;
  northStar: NorthStar | null;
  today: Degree | null;
  completedCount: number;
  waypoints: Waypoint[];
  recentActionIds: string[];
};

type ComposerMode = 'suggested' | 'library' | 'write';

export default function Home() {
  const { loaded } = useHelmFonts();
  const reduced = useReducedMotion();
  const [state, setState] = useState<HomeState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState<null | boolean>(null);
  const [composerMode, setComposerMode] = useState<ComposerMode>('suggested');
  const [composerText, setComposerText] = useState('');
  const [composerWaypointId, setComposerWaypointId] = useState<number | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const cardOpacity = useSharedValue(reduced ? 1 : 0);
  const cardTranslate = useSharedValue(reduced ? 0 : CARD_RISE_PX);
  const didAnimateCard = useRef(false);

  const load = useCallback(async () => {
    const db = await openDb();
    const profile = await db.profile.get();
    if (!profile) {
      setNeedsOnboarding(true);
      return;
    }
    const northStar = await db.northStar.getActive();
    const today = await db.degrees.getForDate(todayIsoDate());
    const recent = await db.degrees.recent(500);
    const completedCount = recent.filter((d) => d.completedAt !== null).length;
    const waypoints = await db.waypoints.list({ activeOnly: true });
    // Recent action ids: the last 14 curated picks the user has seen.
    // Freeform manual entries are not curated and won't intersect.
    const recentActionIds = recent
      .slice(0, 14)
      .map((d) => actionIdFromDegreeText(d.action))
      .filter((id): id is string => id !== null);
    setNeedsOnboarding(false);
    setState({ profile, northStar, today, completedCount, waypoints, recentActionIds });
    setComposerText(today?.action ?? '');
    setComposerWaypointId(today?.waypointId ?? null);
    setComposerMode('suggested');

    refreshSchedule({
      profile,
      now: new Date(),
      lastCompletedAt: lastCompletedFromDegrees(recent),
    }).catch(() => {
      // Notification errors are non-fatal for the home screen; the
      // OS surfaces its own permission UI and users can revisit any
      // time via settings.
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const suggestion = useMemo(() => {
    if (!state) return null;
    return suggestForToday({
      waypoints: state.waypoints.map((w) => ({ label: w.label, detail: w.detail })),
      todayIsoDate: todayIsoDate(),
      recentActionIds: state.recentActionIds,
    });
  }, [state]);

  useEffect(() => {
    // First-arrival settle. `didAnimateCard` prevents replay on state
    // changes (mark-done, composer switches) — the animation is for
    // the moment the card lands, not for every re-render after.
    if (!state || didAnimateCard.current) return;
    didAnimateCard.current = true;
    if (reduced) {
      cardOpacity.value = 1;
      cardTranslate.value = 0;
      return;
    }
    cardOpacity.value = withTiming(1, { duration: motion.screenTransition });
    cardTranslate.value = withTiming(0, { duration: motion.screenTransition });
  }, [state, reduced, cardOpacity, cardTranslate]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardTranslate.value }],
  }));

  if (needsOnboarding === true) return <Redirect href="/onboarding/birthdate" />;
  if (!loaded || !state) return <View style={styles.screen} />;
  if (!state.northStar) return <Redirect href="/onboarding/north-star" />;

  const { profile, northStar, today, completedCount, waypoints } = state;
  const now = new Date();
  const bearing = (completedCount * BEARING_STEP_DEG) % 360;

  const saveDegreeFromText = async (text: string, waypointId: number | null) => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    setBusy(true);
    try {
      const db = await openDb();
      await db.degrees.setForDate({
        assignedDate: todayIsoDate(),
        action: trimmed,
        waypointId,
        source: 'manual',
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const useSuggestion = () => {
    if (!suggestion) return;
    const waypointId = pickWaypointForAction(suggestion, waypoints);
    saveDegreeFromText(suggestion.text, waypointId);
  };

  const useLibraryPick = (action: CuratedAction) => {
    setLibraryOpen(false);
    const waypointId = pickWaypointForAction(action, waypoints);
    saveDegreeFromText(action.text, waypointId);
  };

  const saveWritten = () => saveDegreeFromText(composerText, composerWaypointId);

  const markDone = async () => {
    if (!today || today.completedAt) return;
    setBusy(true);
    try {
      const db = await openDb();
      await db.degrees.markDone(today.id);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const isCompleted = today?.completedAt != null;
  const hasDegree = today != null;

  // Which waypoint today's step (or the suggested one) is toward. Shown
  // as a quiet "toward <label>" line on the card so the mental model
  // stays visible: the daily degree is a small step toward one of your
  // waypoints, on the way to your North Star.
  const waypointForToday = today?.waypointId
    ? (waypoints.find((w) => w.id === today.waypointId) ?? null)
    : null;
  const suggestedWaypointId = suggestion ? pickWaypointForAction(suggestion, waypoints) : null;
  const waypointForSuggestion = suggestedWaypointId
    ? (waypoints.find((w) => w.id === suggestedWaypointId) ?? null)
    : null;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.ringWrap}>
          <SeasonRing
            birthdate={profile.birthdate}
            lifeExpectancy={profile.lifeExpectancy}
            now={now}
            size={RING_SIZE}
            northStar={northStar.text}
          />
          <View style={styles.needleOverlay} pointerEvents="none">
            <AnimatedNeedle size={RING_SIZE} bearing={bearing} />
          </View>
        </View>

        <Animated.View style={[styles.card, cardAnimatedStyle]}>
          {hasDegree ? (
            <>
              <Text style={styles.cardEyebrow}>Today</Text>
              <Text style={styles.degreeText}>{today.action}</Text>
              {waypointForToday ? (
                <Text style={styles.towardLabel}>toward {waypointForToday.label}</Text>
              ) : null}
              {isCompleted ? (
                <Text style={styles.doneNote}>Marked done.</Text>
              ) : (
                <Pressable
                  onPress={markDone}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.primary,
                    styles.primaryMarkDone,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryLabel}>Mark done</Text>
                </Pressable>
              )}
            </>
          ) : composerMode === 'write' ? (
            <>
              <Text style={styles.cardEyebrow}>Today&apos;s one degree</Text>
              <TextInput
                value={composerText}
                onChangeText={setComposerText}
                placeholder="Text the realtor one question."
                placeholderTextColor={colors.ink[500]}
                multiline
                style={styles.composer}
              />
              {waypoints.length > 0 ? (
                <View style={styles.waypointPicker}>
                  <WaypointChip
                    label="Unassigned"
                    active={composerWaypointId === null}
                    onPress={() => setComposerWaypointId(null)}
                  />
                  {waypoints.map((w) => (
                    <WaypointChip
                      key={w.id}
                      label={w.label}
                      active={composerWaypointId === w.id}
                      onPress={() => setComposerWaypointId(w.id)}
                    />
                  ))}
                </View>
              ) : null}
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => setComposerMode('suggested')}
                  style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryLabel}>Back</Text>
                </Pressable>
                <Pressable
                  onPress={saveWritten}
                  disabled={busy || composerText.trim().length === 0}
                  style={({ pressed }) => [
                    styles.primary,
                    styles.primaryInRow,
                    pressed && styles.pressed,
                    (busy || composerText.trim().length === 0) && styles.disabled,
                  ]}
                >
                  <Text style={styles.primaryLabel}>Set it</Text>
                </Pressable>
              </View>
            </>
          ) : suggestion ? (
            <>
              <Text style={styles.cardEyebrow}>Today</Text>
              <Text style={styles.degreeText}>{suggestion.text}</Text>
              {waypointForSuggestion ? (
                <Text style={styles.towardLabel}>toward {waypointForSuggestion.label}</Text>
              ) : null}
              <View style={styles.stackActions}>
                <Pressable
                  onPress={useSuggestion}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.primary,
                    styles.primaryStretch,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryLabel}>Use this</Text>
                </Pressable>
                <Pressable
                  onPress={() => setLibraryOpen(true)}
                  style={({ pressed }) => [
                    styles.secondary,
                    styles.secondaryStretch,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryLabel}>Pick another</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => setComposerMode('write')}
                style={({ pressed }) => [styles.tertiary, pressed && styles.pressed]}
              >
                <Text style={styles.tertiaryLabel}>Write your own</Text>
              </Pressable>
            </>
          ) : null}
        </Animated.View>

        <View style={styles.navRow}>
          <NavItem href="/voyage" label="Voyage" />
          <NavItem href="/log" label="Log" />
          <NavItem href="/share" label="Share" />
          <NavItem href="/settings" label="Settings" />
        </View>
      </ScrollView>

      <LibrarySheet
        visible={libraryOpen}
        onDismiss={() => setLibraryOpen(false)}
        onPick={useLibraryPick}
      />
    </SafeAreaView>
  );
}

function WaypointChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function NavItem({
  href,
  label,
}: {
  href: '/voyage' | '/log' | '/share' | '/settings';
  label: string;
}) {
  return (
    <Link href={href} asChild>
      <Pressable style={({ pressed }) => [styles.navLink, pressed && styles.pressed]}>
        <Text style={styles.navLabel}>{label}</Text>
      </Pressable>
    </Link>
  );
}

function LibrarySheet({
  visible,
  onDismiss,
  onPick,
}: {
  visible: boolean;
  onDismiss: () => void;
  onPick: (a: CuratedAction) => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.libraryScreen}>
        <View style={styles.libraryHeader}>
          <Pressable
            onPress={onDismiss}
            style={({ pressed }) => [styles.headerBack, pressed && styles.pressed]}
          >
            <Text style={styles.headerBackLabel}>Back</Text>
          </Pressable>
          <Text style={styles.libraryTitle}>A degree for today</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView contentContainerStyle={styles.libraryContent}>
          {CURATED_ACTIONS.map((action) => (
            <Pressable
              key={action.id}
              onPress={() => onPick(action)}
              style={({ pressed }) => [styles.libraryRow, pressed && styles.libraryRowPressed]}
            >
              <Text style={styles.libraryRowText}>{action.text}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// Try to attach the picked action to the best-fit waypoint so the
// Chart's course-marks land somewhere. If no waypoint's tags overlap
// the action's, leave it unassigned rather than guess.
const pickWaypointForAction = (action: CuratedAction, waypoints: Waypoint[]): number | null => {
  let best: { id: number; score: number } | null = null;
  for (const w of waypoints) {
    const wTags = new Set(tagsForWaypoint({ label: w.label, detail: w.detail }));
    const score = action.tags.filter((t) => wTags.has(t)).length;
    if (score > 0 && (best === null || score > best.score)) {
      best = { id: w.id, score };
    }
  }
  return best?.id ?? null;
};

// Curated actions on disk look like their text — we don't add a
// separate column for the id. Reconstruct the id by exact text match
// so we can avoid suggesting an action the user just saw. Nothing
// breaks if the mapping misses; it just widens the fresh pool.
const actionIdFromDegreeText = (text: string): string | null => {
  const trimmed = text.trim();
  const match = CURATED_ACTIONS.find((a) => a.text === trimmed);
  return match?.id ?? null;
};

// Re-export for tests / dev routes if they ever need it. Not currently
// consumed but documents the round-trip.
export { actionIdFromDegreeText, findAction };

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingBottom: spacing.section * 2,
  },
  ringWrap: {
    marginTop: spacing.hero,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: RING_SIZE,
  },
  needleOverlay: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
  },
  card: {
    marginTop: spacing.hero,
    marginHorizontal: spacing.gutter,
    paddingHorizontal: spacing.s8,
    paddingVertical: spacing.s10,
    backgroundColor: colors.foam[0],
    borderRadius: radii.card,
    // Soft warm daylight lift, not a dark drop shadow (DESIGN §7).
    shadowColor: colors.ink[900],
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 2,
  },
  cardEyebrow: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    marginBottom: spacing.s3,
  },
  degreeText: {
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  // Quiet second-read below the degree text. Reads like an aside, not
  // a label — no colon, no eyebrow, just "toward <waypoint>" in ink.500
  // so the eye lands on the degree first and picks this up on the
  // second pass (DESIGN §11 hierarchy).
  towardLabel: {
    marginTop: spacing.s3,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  composer: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: 19,
    lineHeight: 28,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
    marginTop: spacing.s2,
    minHeight: 72,
  },
  waypointPicker: {
    marginTop: spacing.s5,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  chip: {
    paddingHorizontal: spacing.s4,
    paddingVertical: spacing.s2,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.sea[200],
  },
  chipActive: {
    borderColor: colors.sun[500],
  },
  chipLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  chipLabelActive: {
    color: colors.sun[500],
  },
  rowActions: {
    marginTop: spacing.s6,
    flexDirection: 'row',
    gap: spacing.s4,
  },
  stackActions: {
    marginTop: spacing.s6,
    gap: spacing.s3,
  },
  primary: {
    alignItems: 'center',
    paddingVertical: spacing.s4,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.pill,
    backgroundColor: colors.sun[500],
  },
  primaryInRow: {
    flex: 1,
  },
  primaryStretch: {
    alignSelf: 'stretch',
  },
  // "Mark done" sits in the has-degree card directly below the action
  // paragraph; the paragraph has no bottom margin of its own, so the
  // button carries the whole gap. `hero`-sized breathing per DESIGN §7.
  primaryMarkDone: {
    marginTop: spacing.s8,
    alignSelf: 'stretch',
  },
  secondaryStretch: {
    flex: 0,
    alignSelf: 'stretch',
  },
  primaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  secondary: {
    alignItems: 'center',
    paddingVertical: spacing.s4,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
    flex: 1,
  },
  secondaryLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  tertiary: {
    marginTop: spacing.s4,
    alignItems: 'center',
    paddingVertical: spacing.s3,
  },
  tertiaryLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
  doneNote: {
    marginTop: spacing.s8,
    color: colors.sun[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  navRow: {
    marginTop: spacing.hero,
    paddingHorizontal: spacing.gutter,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navLink: {
    paddingVertical: spacing.s3,
    paddingHorizontal: spacing.s2,
  },
  navLabel: {
    color: colors.ink[900],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  libraryScreen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  libraryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.s5,
    paddingBottom: spacing.s5,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
  },
  headerBack: {
    paddingVertical: spacing.s2,
    paddingHorizontal: spacing.s3,
  },
  headerBackLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  libraryTitle: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  headerSpacer: {
    width: spacing.s10,
  },
  libraryContent: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.section,
  },
  libraryRow: {
    paddingVertical: spacing.s5,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
  },
  libraryRowPressed: {
    opacity: 0.6,
  },
  libraryRowText: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
