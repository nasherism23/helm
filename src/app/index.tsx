import { Link, Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeasonRing } from '@/components/SeasonRing';
import { openDb } from '@/lib/db';
import type { Degree, Heading, NorthStar, Profile } from '@/lib/db/types';
import { lastCompletedFromDegrees, refreshSchedule } from '@/lib/notifications/scheduler';
import { currentSeasonOrdinal, type Season } from '@/lib/seasons';
import { todayIsoDate } from '@/lib/today';
import { AnimatedNeedle } from '@/motion/AnimatedNeedle';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * The Helm — home. DESIGN §6.
 *
 * The ring occupies the upper two-thirds. Today's degree sits on a
 * `sea.800` card beneath with a single `Mark done` action. Season
 * coordinates read as data in the corner (a quiet echo of what the
 * ring centre already carries). The chart / log nav row appears when
 * the screen is scrolled — no tab bar competing with the ring.
 *
 * First-run redirects to onboarding; missing pieces along the way
 * bounce back so a user who quit mid-flow lands on the right step.
 *
 * The needle points at a derived bearing that turns each time a
 * degree is completed — the "one satisfying moment" the app affords
 * itself (DESIGN §5). Bearing is a deterministic function of the
 * count of completed degrees so it survives restarts and reads the
 * same on every render, matching how a compass would.
 */

const RING_SIZE = 320;
const BEARING_STEP_DEG = 24;

const SEASON_LABEL: Record<Season, string> = {
  spring: 'SPRING',
  summer: 'SUMMER',
  fall: 'FALL',
  winter: 'WINTER',
};

type HomeState = {
  profile: Profile;
  northStar: NorthStar | null;
  today: Degree | null;
  completedCount: number;
  headings: Heading[];
};

export default function Home() {
  const { loaded } = useHelmFonts();
  const [state, setState] = useState<HomeState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState<null | boolean>(null);
  const [composerText, setComposerText] = useState('');
  const [composerHeadingId, setComposerHeadingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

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
    const headings = await db.headings.list({ activeOnly: true });
    setNeedsOnboarding(false);
    setState({ profile, northStar, today, completedCount, headings });
    setComposerText(today?.action ?? '');
    setComposerHeadingId(today?.headingId ?? null);

    // Re-schedule daily reflection + drift nudge each time home
    // regains focus: this is when the numbers might have changed
    // (edit, completion) and when the app is guaranteed to be
    // running long enough to schedule without racing the OS.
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

  if (needsOnboarding === true) return <Redirect href="/onboarding/birthdate" />;
  if (!loaded || !state) return <View style={styles.screen} />;
  if (!state.northStar) return <Redirect href="/onboarding/north-star" />;

  const { profile, northStar, today, completedCount, headings } = state;
  const now = new Date();
  const { season, ordinal } = currentSeasonOrdinal(profile.birthdate, now);
  const bearing = (completedCount * BEARING_STEP_DEG) % 360;

  const saveDegree = async () => {
    const trimmed = composerText.trim();
    if (trimmed.length === 0) return;
    setBusy(true);
    try {
      const db = await openDb();
      await db.degrees.setForDate({
        assignedDate: todayIsoDate(),
        action: trimmed,
        headingId: composerHeadingId,
        source: 'manual',
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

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

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.corner} pointerEvents="none">
        <Text style={styles.coordinates}>
          {SEASON_LABEL[season]} {ordinal} / {profile.lifeExpectancy}
        </Text>
      </View>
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

        <View style={styles.card}>
          {hasDegree ? (
            <>
              <Text style={styles.degreeText}>{today.action}</Text>
              {isCompleted ? (
                <Text style={styles.doneNote}>Marked done.</Text>
              ) : (
                <Pressable
                  onPress={markDone}
                  disabled={busy}
                  style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
                >
                  <Text style={styles.actionLabel}>Mark done</Text>
                </Pressable>
              )}
            </>
          ) : (
            <>
              <Text style={styles.help}>Today&apos;s one degree.</Text>
              <TextInput
                value={composerText}
                onChangeText={setComposerText}
                placeholder="Text the realtor one question."
                placeholderTextColor={colors.instrument.textDim}
                multiline
                style={styles.composer}
              />
              {headings.length > 0 ? (
                <View style={styles.headingPicker}>
                  <HeadingChip
                    label="Unassigned"
                    active={composerHeadingId === null}
                    onPress={() => setComposerHeadingId(null)}
                  />
                  {headings.map((h) => (
                    <HeadingChip
                      key={h.id}
                      label={h.label}
                      active={composerHeadingId === h.id}
                      onPress={() => setComposerHeadingId(h.id)}
                    />
                  ))}
                </View>
              ) : null}
              <Pressable
                onPress={saveDegree}
                disabled={busy}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
              >
                <Text style={styles.actionLabel}>Set it</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={styles.navRow}>
          <Link href="/chart" asChild>
            <Pressable style={({ pressed }) => [styles.navLink, pressed && styles.actionPressed]}>
              <Text style={styles.navLabel}>Chart</Text>
            </Pressable>
          </Link>
          <Link href="/log" asChild>
            <Pressable style={({ pressed }) => [styles.navLink, pressed && styles.actionPressed]}>
              <Text style={styles.navLabel}>Log</Text>
            </Pressable>
          </Link>
          <Link href="/share" asChild>
            <Pressable style={({ pressed }) => [styles.navLink, pressed && styles.actionPressed]}>
              <Text style={styles.navLabel}>Share</Text>
            </Pressable>
          </Link>
          <Link href="/settings" asChild>
            <Pressable style={({ pressed }) => [styles.navLink, pressed && styles.actionPressed]}>
              <Text style={styles.navLabel}>Settings</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HeadingChip({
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
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.actionPressed,
      ]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.instrument.background,
  },
  corner: {
    position: 'absolute',
    top: spacing.section,
    left: spacing.gutter,
    zIndex: 2,
  },
  coordinates: {
    color: colors.instrument.textDim,
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    textTransform: typography.data.textTransform,
  },
  content: {
    paddingBottom: spacing.section * 2,
  },
  ringWrap: {
    marginTop: spacing.section * 2,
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
    marginTop: spacing.section,
    marginHorizontal: spacing.gutter,
    padding: spacing.s5,
    backgroundColor: colors.instrument.surface,
    borderRadius: radii.card,
  },
  help: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  degreeText: {
    color: colors.instrument.text,
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  composer: {
    color: colors.instrument.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    borderBottomWidth: 1,
    borderBottomColor: colors.instrument.border,
    paddingVertical: spacing.s3,
    marginTop: spacing.s3,
    minHeight: 60,
  },
  headingPicker: {
    marginTop: spacing.s4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  chip: {
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.instrument.border,
  },
  chipActive: {
    borderColor: colors.instrument.text,
  },
  chipLabel: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  chipLabelActive: {
    color: colors.instrument.text,
  },
  action: {
    marginTop: spacing.s5,
    alignItems: 'center',
    paddingVertical: spacing.s3,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.instrument.border,
  },
  actionPressed: {
    opacity: 0.7,
  },
  actionLabel: {
    color: colors.instrument.text,
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  doneNote: {
    marginTop: spacing.s3,
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  navRow: {
    marginTop: spacing.section * 2,
    paddingHorizontal: spacing.gutter,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navLink: {
    paddingVertical: spacing.s2,
  },
  navLabel: {
    color: colors.instrument.text,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
});
