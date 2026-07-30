import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { Degree, NorthStar, Waypoint } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * The Chart — DESIGN §6 / AGENTS §5.
 *
 * North Star at top in `display`. Waypoints sit below as a clean vertical
 * list of white cards, each carrying a short course line — `sea.400`
 * marks for the degrees you've already logged, then one `sun.500` mark
 * ahead of them for the next step. A thin `sea.200` hairline runs the
 * full width behind the marks — the water ahead, drawn in daylight.
 *
 * Free-tier writes: North Star edits route back through the onboarding
 * writing step; waypoints are created here with an inline composer.
 */

const MAX_VISIBLE_MARKS = 20;

type ChartRow = {
  waypoint: Waypoint;
  completed: Degree[];
};

export default function Chart() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [northStar, setNorthStar] = useState<NorthStar | null>(null);
  const [rows, setRows] = useState<ChartRow[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerLabel, setComposerLabel] = useState('');
  const [composerDetail, setComposerDetail] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const db = await openDb();
    const ns = await db.northStar.getActive();
    setNorthStar(ns);
    if (!ns) {
      setRows([]);
      return;
    }
    const waypoints = await db.waypoints.list({ activeOnly: true });
    const withDegrees = await Promise.all(
      waypoints.map(async (w) => ({
        waypoint: w,
        completed: await db.degrees.listByWaypoint(w.id),
      })),
    );
    setRows(withDegrees);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const saveWaypoint = async () => {
    if (!northStar) return;
    const label = composerLabel.trim();
    if (label.length === 0) return;
    setSaving(true);
    try {
      const db = await openDb();
      await db.waypoints.create({
        northStarId: northStar.id,
        label,
        ...(composerDetail.trim() ? { detail: composerDetail.trim() } : {}),
      });
      setComposerLabel('');
      setComposerDetail('');
      setComposerOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
              <Text style={styles.backLabel}>Back</Text>
            </Pressable>
          </Link>
          <View style={styles.headerSpacer} />
          <Link href="/journey" asChild>
            <Pressable style={({ pressed }) => [styles.journeyLink, pressed && styles.pressed]}>
              <Text style={styles.journeyLinkLabel}>Journey</Text>
            </Pressable>
          </Link>
        </View>

        <Text style={styles.sectionLabel}>North Star</Text>
        {northStar ? (
          <Pressable
            onPress={() => router.push('/onboarding/north-star')}
            style={({ pressed }) => [styles.northStarWrap, pressed && styles.pressed]}
          >
            <Text style={styles.northStar}>{northStar.text}</Text>
          </Pressable>
        ) : (
          <Link href="/onboarding/north-star" asChild>
            <Pressable style={({ pressed }) => [styles.emptyNs, pressed && styles.pressed]}>
              <Text style={styles.emptyLabel}>Set your North Star</Text>
            </Pressable>
          </Link>
        )}

        <View style={styles.waypointsBlock}>
          <Text style={styles.sectionLabel}>Waypoints</Text>
          <Text style={styles.sectionExplainer}>
            A few marks worth steering toward on the way to your North Star. Each small step you log
            is a degree toward one.
          </Text>
          {rows.length === 0 && !composerOpen ? (
            <Text style={styles.emptyBody}>No waypoints yet. Add one.</Text>
          ) : null}
          {rows.map((row) => (
            <WaypointRow key={row.waypoint.id} row={row} />
          ))}
          {composerOpen ? (
            <View style={styles.composer}>
              <TextInput
                value={composerLabel}
                onChangeText={setComposerLabel}
                placeholder="Live near water"
                placeholderTextColor={colors.ink[500]}
                style={styles.composerLabel}
              />
              <TextInput
                value={composerDetail}
                onChangeText={setComposerDetail}
                placeholder="Optional: a note to yourself."
                placeholderTextColor={colors.ink[500]}
                style={styles.composerDetail}
              />
              <View style={styles.composerActions}>
                <Pressable
                  onPress={() => {
                    setComposerOpen(false);
                    setComposerLabel('');
                    setComposerDetail('');
                  }}
                  style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryLabel}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={saveWaypoint}
                  disabled={saving}
                  style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryLabel}>{saving ? 'Saving' : 'Add waypoint'}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setComposerOpen(true)}
              style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
              disabled={!northStar}
            >
              <Text style={styles.addLabel}>+ Add waypoint</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function WaypointRow({ row }: { row: ChartRow }) {
  const count = row.completed.length;
  const shown = Math.min(count, MAX_VISIBLE_MARKS);
  const overflow = count - shown;
  const isEmpty = count === 0;
  return (
    <View style={styles.waypointCard}>
      <View style={styles.waypointLabelRow}>
        <Text style={styles.waypointLabel}>{row.waypoint.label}</Text>
        {isEmpty ? null : (
          <Text style={styles.waypointMeta}>{count === 1 ? '1 step' : `${count} steps`}</Text>
        )}
      </View>
      {row.waypoint.detail ? (
        <Text style={styles.waypointDetail}>{row.waypoint.detail}</Text>
      ) : null}
      {isEmpty ? (
        // A waypoint with no steps used to render as the hairline with a
        // lonely gold pip and a bare "0" — read as noise. Replace with a
        // warm invitation (DESIGN §8) that reads as an opening, not an
        // empty stat. The gold next-step mark returns as soon as the
        // first degree lands.
        <Text style={styles.emptyInvitation}>No steps yet — your next one starts here.</Text>
      ) : (
        <>
          <View style={styles.routeWrap}>
            <View style={styles.routeLine} />
            <View style={styles.routeMarks}>
              {Array.from({ length: shown }).map((_, i) => (
                <View key={i} style={styles.mark} />
              ))}
              {/* One gold mark ahead of what you've done — the next step,
                  per DESIGN §6. */}
              <View style={styles.nextMark} />
            </View>
          </View>
          {overflow > 0 ? <Text style={styles.overflow}>{`+${overflow} more`}</Text> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section * 2,
  },
  header: {
    paddingTop: spacing.s3,
    paddingBottom: spacing.section,
    flexDirection: 'row',
  },
  back: {
    paddingVertical: spacing.s3,
    paddingRight: spacing.s4,
  },
  pressed: {
    opacity: 0.75,
  },
  backLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  headerSpacer: {
    flex: 1,
  },
  journeyLink: {
    paddingVertical: spacing.s3,
    paddingLeft: spacing.s4,
  },
  journeyLinkLabel: {
    // Symmetric weight to the Back link on the left — same caption
    // scale, same ink.500 so the header reads as a quiet frame around
    // the chart, not a heavy nav bar.
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  sectionLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    marginBottom: spacing.s4,
  },
  northStarWrap: {
    marginBottom: spacing.hero,
  },
  northStar: {
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  emptyNs: {
    marginBottom: spacing.hero,
    paddingVertical: spacing.s6,
    borderWidth: 1,
    borderColor: colors.sea[200],
    borderRadius: radii.card,
    alignItems: 'center',
  },
  emptyLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  waypointsBlock: {
    marginTop: spacing.s4,
  },
  sectionExplainer: {
    // DESIGN §8: warm, second person, plain — teaches the model
    // (destination → waypoints → daily degrees) without jargon. Sits
    // under the caption label as body copy, so the eyebrow reads as a
    // label and this reads as a hopeful sentence.
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginBottom: spacing.s6,
  },
  emptyBody: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginBottom: spacing.s6,
  },
  waypointCard: {
    marginBottom: spacing.s5,
    padding: spacing.s6,
    backgroundColor: colors.foam[0],
    borderRadius: radii.card,
    // Soft warm daylight lift, not a dark drop shadow (DESIGN §7).
    shadowColor: colors.ink[900],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 1,
  },
  waypointLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  waypointLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  waypointMeta: {
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
  },
  waypointDetail: {
    marginTop: spacing.s2,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  emptyInvitation: {
    // Replaces the route line for a zero-step waypoint. Body text in
    // ink.500 reads as a soft invitation rather than a stat; sits
    // in the same vertical slot the route line would occupy so cards
    // keep a consistent rhythm at the bottom edge.
    marginTop: spacing.s5,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  routeWrap: {
    marginTop: spacing.s5,
    height: 14,
    justifyContent: 'center',
  },
  routeLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.sea[200],
  },
  routeMarks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 14,
  },
  mark: {
    width: 2,
    height: 14,
    backgroundColor: colors.sea[400],
  },
  nextMark: {
    width: 3,
    height: 14,
    borderRadius: 1.5,
    backgroundColor: colors.sun[500],
  },
  overflow: {
    marginTop: spacing.s3,
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    letterSpacing: typography.data.letterSpacing,
  },
  composer: {
    marginTop: spacing.s3,
    padding: spacing.s6,
    borderWidth: 1,
    borderColor: colors.sea[200],
    borderRadius: radii.card,
  },
  composerLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
    paddingVertical: spacing.s3,
  },
  composerDetail: {
    marginTop: spacing.s4,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    paddingVertical: spacing.s3,
  },
  composerActions: {
    marginTop: spacing.s6,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.s4,
  },
  secondaryAction: {
    paddingVertical: spacing.s3,
    paddingHorizontal: spacing.s5,
  },
  secondaryLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  primaryAction: {
    paddingVertical: spacing.s3,
    paddingHorizontal: spacing.s6,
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
  addRow: {
    marginTop: spacing.s3,
    paddingVertical: spacing.s6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.sea[200],
    borderStyle: 'dashed',
    borderRadius: radii.card,
  },
  addLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
