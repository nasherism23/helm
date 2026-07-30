import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JourneyMap, type MapWaypoint } from '@/components/JourneyMap';
import { openDb } from '@/lib/db';
import type { Waypoint } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, effects, radii, spacing, typography } from '@/theme/tokens';

/**
 * The Voyage screen — DESIGN §6, §10.5, §11.
 *
 * One screen, both jobs: the map is the hero, waypoint management sits
 * quietly around it. Route/journey stays the star (§11.1); the header's
 * Add link and the on-marker tap-through both live at the calmer edge.
 *
 * Reached in two ways:
 * 1. Post-onboarding (`?from=onboarding`) as the visual payoff — no
 *    top header, no Add link, just the map + Continue. First sight
 *    of the user's own voyage is uncluttered by chrome.
 * 2. Home nav's Voyage tab — Back on the left, Add on the right,
 *    marker taps open a management sheet.
 *
 * Empty-state (no waypoints) surfaces a warm invitation with the same
 * Add composer inline, rather than rendering a broken two-dot map.
 */

const MAX_VISIBLE_MARKS = 20;

type LoadedState = {
  northStar: string | null;
  northStarId: number | null;
  waypoints: Waypoint[];
  completedByWaypoint: Record<number, number>;
};

export default function Voyage() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const { width, height } = useWindowDimensions();
  const [state, setState] = useState<LoadedState | null>(null);
  const [selectedWaypointId, setSelectedWaypointId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [composerLabel, setComposerLabel] = useState('');
  const [composerDetail, setComposerDetail] = useState('');
  const [saving, setSaving] = useState(false);

  const params = useLocalSearchParams<{ from?: string }>();
  const fromOnboarding = params.from === 'onboarding';

  const load = useCallback(async () => {
    const db = await openDb();
    const ns = await db.northStar.getActive();
    const wps = await db.waypoints.list({ activeOnly: true });
    const counts: Record<number, number> = {};
    for (const w of wps) {
      counts[w.id] = (await db.degrees.listByWaypoint(w.id)).length;
    }
    setState({
      northStar: ns?.text ?? null,
      northStarId: ns?.id ?? null,
      waypoints: wps,
      completedByWaypoint: counts,
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const advance = () => {
    if (fromOnboarding) {
      router.replace('/');
    } else {
      router.back();
    }
  };

  const editNorthStar = () => {
    router.push('/onboarding/north-star');
  };

  const openAdd = () => {
    setComposerLabel('');
    setComposerDetail('');
    setAddOpen(true);
  };

  const saveNewWaypoint = async () => {
    if (!state?.northStarId) return;
    const label = composerLabel.trim();
    if (label.length === 0) return;
    setSaving(true);
    try {
      const db = await openDb();
      await db.waypoints.create({
        northStarId: state.northStarId,
        label,
        ...(composerDetail.trim() ? { detail: composerDetail.trim() } : {}),
      });
      setAddOpen(false);
      setComposerLabel('');
      setComposerDetail('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const removeWaypoint = (id: number) => {
    Alert.alert(
      'Remove this waypoint?',
      'The steps you logged toward it stay in your log; the mark comes off the chart.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'default',
          onPress: async () => {
            const db = await openDb();
            await db.waypoints.remove(id);
            setSelectedWaypointId(null);
            await load();
          },
        },
      ],
    );
  };

  /**
   * Mark this waypoint as reached, cascading to any earlier waypoints
   * that haven't yet been marked. Reachedness is enforced-contiguous
   * from the start so the solid trail on the chart never has gaps —
   * marking waypoint 3 implies you also passed 1 and 2 on the way.
   */
  const markReached = async (waypointIndex: number) => {
    if (!state) return;
    const db = await openDb();
    const now = new Date();
    for (let j = 0; j <= waypointIndex; j += 1) {
      const w = state.waypoints[j];
      if (w && w.reachedAt === null) {
        await db.waypoints.setReachedAt(w.id, now);
      }
    }
    setSelectedWaypointId(null);
    await load();
  };

  /**
   * Un-mark this waypoint as reached, cascading forward to any later
   * waypoints that were marked. Same contiguity rule in reverse: if
   * you un-reach waypoint 2, waypoints 3+ must also be un-reached
   * because they were only reachable via 2.
   */
  const unmarkReached = async (waypointIndex: number) => {
    if (!state) return;
    const db = await openDb();
    for (let j = waypointIndex; j < state.waypoints.length; j += 1) {
      const w = state.waypoints[j];
      if (w && w.reachedAt !== null) {
        await db.waypoints.setReachedAt(w.id, null);
      }
    }
    setSelectedWaypointId(null);
    await load();
  };

  const mapWaypoints: MapWaypoint[] = useMemo(
    () => (state?.waypoints ?? []).map((w) => ({ id: w.id, label: w.label })),
    [state?.waypoints],
  );
  const selectedWaypoint = useMemo(
    () => state?.waypoints.find((w) => w.id === selectedWaypointId) ?? null,
    [state?.waypoints, selectedWaypointId],
  );
  const selectedWaypointIndex = useMemo(
    () => state?.waypoints.findIndex((w) => w.id === selectedWaypointId) ?? -1,
    [state?.waypoints, selectedWaypointId],
  );
  // Number of contiguous reached waypoints from the start. The
  // cascading mark/unmark actions guarantee this is a contiguous run,
  // so a simple takeWhile gives the front of the solid trail.
  const reachedCount = useMemo(() => {
    if (!state) return 0;
    let count = 0;
    for (const w of state.waypoints) {
      if (w.reachedAt !== null) count += 1;
      else break;
    }
    return count;
  }, [state]);

  if (!loaded || !state) return <SafeAreaView style={styles.screen} />;

  const { northStar, waypoints } = state;
  const showMap = northStar !== null && waypoints.length > 0;

  // Reserve room for chrome. Post-onboarding renders no header and a
  // Continue footer; every other entry renders a header (Back + Add)
  // and no footer. Either way, the map's start dot and destination
  // clear whichever chrome is present.
  const chromeReserve = 72;
  const mapHeight = height - chromeReserve;

  return (
    <View style={styles.screen}>
      {!fromOnboarding ? (
        <SafeAreaView style={styles.header} edges={['top']}>
          <Link href="/" asChild>
            <Pressable style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}>
              <Text style={styles.headerLabel}>Back</Text>
            </Pressable>
          </Link>
          <View style={styles.headerSpacer} />
          <Pressable
            onPress={openAdd}
            style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
          >
            <Text style={styles.headerLabel}>Add waypoint</Text>
          </Pressable>
        </SafeAreaView>
      ) : null}

      <View style={styles.mapWrap}>
        {showMap ? (
          <JourneyMap
            northStar={northStar}
            waypoints={mapWaypoints}
            width={width}
            height={mapHeight}
            reachedCount={reachedCount}
            assembleOnMount
            onWaypointPress={setSelectedWaypointId}
            onNorthStarPress={editNorthStar}
          />
        ) : (
          <EmptyVoyage northStarPresent={northStar !== null} onAdd={openAdd} />
        )}
      </View>

      {fromOnboarding ? (
        <SafeAreaView style={styles.footer} edges={['bottom']}>
          <Pressable
            onPress={advance}
            style={({ pressed }) => [styles.footerAction, pressed && styles.pressed]}
          >
            <Text style={styles.footerLabel}>Continue to the Helm</Text>
          </Pressable>
        </SafeAreaView>
      ) : null}

      <WaypointSheet
        waypoint={selectedWaypoint}
        completed={selectedWaypoint ? (state.completedByWaypoint[selectedWaypoint.id] ?? 0) : 0}
        onDismiss={() => setSelectedWaypointId(null)}
        onMarkReached={
          selectedWaypoint && selectedWaypointIndex >= 0
            ? () => markReached(selectedWaypointIndex)
            : () => undefined
        }
        onUnmarkReached={
          selectedWaypoint && selectedWaypointIndex >= 0
            ? () => unmarkReached(selectedWaypointIndex)
            : () => undefined
        }
        onRemove={selectedWaypoint ? () => removeWaypoint(selectedWaypoint.id) : () => undefined}
      />

      <AddWaypointSheet
        visible={addOpen}
        label={composerLabel}
        detail={composerDetail}
        saving={saving}
        onLabelChange={setComposerLabel}
        onDetailChange={setComposerDetail}
        onDismiss={() => setAddOpen(false)}
        onSave={saveNewWaypoint}
      />
    </View>
  );
}

function EmptyVoyage({
  northStarPresent,
  onAdd,
}: {
  northStarPresent: boolean;
  onAdd: () => void;
}) {
  if (!northStarPresent) {
    return (
      <View style={styles.emptyBody}>
        <Text style={styles.emptyTitle}>Name a North Star first.</Text>
        <Text style={styles.emptyHelp}>The chart draws once you have somewhere to point.</Text>
        <Link href="/onboarding/north-star" asChild>
          <Pressable style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <Text style={styles.primaryLabel}>Set your North Star</Text>
          </Pressable>
        </Link>
      </View>
    );
  }
  return (
    <View style={styles.emptyBody}>
      <Text style={styles.emptyTitle}>Your journey starts as soon as you name a mark.</Text>
      <Text style={styles.emptyHelp}>Add a waypoint or two — the route will draw itself.</Text>
      <Pressable
        onPress={onAdd}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
      >
        <Text style={styles.primaryLabel}>Add your first waypoint</Text>
      </Pressable>
    </View>
  );
}

function WaypointSheet({
  waypoint,
  completed,
  onDismiss,
  onMarkReached,
  onUnmarkReached,
  onRemove,
}: {
  waypoint: Waypoint | null;
  completed: number;
  onDismiss: () => void;
  onMarkReached: () => void;
  onUnmarkReached: () => void;
  onRemove: () => void;
}) {
  const visible = waypoint !== null;
  const shown = Math.min(completed, MAX_VISIBLE_MARKS);
  const overflow = completed - shown;
  const isReached = waypoint?.reachedAt != null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <Pressable style={styles.sheetBackdrop} onPress={onDismiss}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          {waypoint ? (
            <>
              <Text style={styles.sheetLabel}>{waypoint.label}</Text>
              {waypoint.detail ? <Text style={styles.sheetDetail}>{waypoint.detail}</Text> : null}

              <Text style={styles.sheetMeta}>
                {isReached
                  ? 'Reached — the mark sits behind you now.'
                  : completed === 0
                    ? 'No steps yet — your next one starts here.'
                    : completed === 1
                      ? '1 step taken'
                      : `${completed} steps taken`}
              </Text>

              {!isReached && completed > 0 ? (
                <View style={styles.routeWrap}>
                  <View style={styles.routeLine} />
                  <View style={styles.routeMarks}>
                    {Array.from({ length: shown }).map((_, i) => (
                      <View key={i} style={styles.mark} />
                    ))}
                    <View style={styles.nextMark} />
                  </View>
                </View>
              ) : null}
              {overflow > 0 && !isReached ? (
                <Text style={styles.overflow}>{`+${overflow} more`}</Text>
              ) : null}

              {/* Primary action — mark or un-mark. Reached actions are
                  in-brand warm phrasing (§8), never a "check" or a
                  "complete." Un-mark is the reversal for the mistake
                  case, styled subordinate. */}
              {isReached ? (
                <Pressable
                  onPress={onUnmarkReached}
                  style={({ pressed }) => [styles.sheetPrimaryQuiet, pressed && styles.pressed]}
                >
                  <Text style={styles.sheetPrimaryQuietLabel}>Un-mark as reached</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={onMarkReached}
                  style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}
                >
                  <Text style={styles.sheetPrimaryLabel}>Mark as reached</Text>
                </Pressable>
              )}

              <View style={styles.sheetActions}>
                <Pressable
                  onPress={onDismiss}
                  style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryLabel}>Close</Text>
                </Pressable>
                <Pressable
                  onPress={onRemove}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <Text style={styles.removeLabel}>Remove waypoint</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddWaypointSheet({
  visible,
  label,
  detail,
  saving,
  onLabelChange,
  onDetailChange,
  onDismiss,
  onSave,
}: {
  visible: boolean;
  label: string;
  detail: string;
  saving: boolean;
  onLabelChange: (v: string) => void;
  onDetailChange: (v: string) => void;
  onDismiss: () => void;
  onSave: () => void;
}) {
  const canSave = label.trim().length > 0 && !saving;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <Pressable style={styles.sheetBackdrop} onPress={onDismiss}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.sheetPrompt}>A new mark on the chart</Text>
          <TextInput
            value={label}
            onChangeText={onLabelChange}
            placeholder="Live near water"
            placeholderTextColor={colors.ink[500]}
            style={styles.composerLabel}
            autoFocus
          />
          <TextInput
            value={detail}
            onChangeText={onDetailChange}
            placeholder="Optional: a note to yourself."
            placeholderTextColor={colors.ink[500]}
            style={styles.composerDetail}
          />
          <View style={styles.sheetActions}>
            <Pressable
              onPress={onDismiss}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              disabled={!canSave}
              style={({ pressed }) => [
                styles.primaryInline,
                pressed && styles.pressed,
                !canSave && styles.disabled,
              ]}
            >
              <Text style={styles.primaryLabel}>{saving ? 'Saving' : 'Add'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sand[100],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
  },
  headerAction: {
    paddingVertical: spacing.s3,
  },
  headerLabel: {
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
  mapWrap: {
    flex: 1,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: spacing.s5,
  },
  footerAction: {
    paddingHorizontal: spacing.s6,
    paddingVertical: spacing.s3,
  },
  footerLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  pressed: {
    opacity: 0.7,
  },
  emptyBody: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.gutter,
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
  primaryInline: {
    paddingHorizontal: spacing.s6,
    paddingVertical: spacing.s3,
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
  disabled: {
    opacity: 0.5,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: effects.overlay,
  },
  sheet: {
    backgroundColor: colors.foam[0],
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.section,
    paddingBottom: spacing.hero,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
  },
  sheetLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  sheetDetail: {
    marginTop: spacing.s2,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  sheetMeta: {
    marginTop: spacing.s5,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  sheetPrompt: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
    marginBottom: spacing.s4,
  },
  composerLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: 19,
    lineHeight: 28,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
    marginTop: spacing.s3,
  },
  composerDetail: {
    marginTop: spacing.s4,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s3,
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
  sheetPrimary: {
    marginTop: spacing.section,
    alignSelf: 'stretch',
    paddingVertical: spacing.s4,
    borderRadius: radii.pill,
    backgroundColor: colors.sun[500],
    alignItems: 'center',
  },
  sheetPrimaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  sheetPrimaryQuiet: {
    marginTop: spacing.section,
    alignSelf: 'stretch',
    paddingVertical: spacing.s4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
    alignItems: 'center',
  },
  sheetPrimaryQuietLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  sheetActions: {
    marginTop: spacing.s5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  secondary: {
    paddingHorizontal: spacing.s5,
    paddingVertical: spacing.s3,
  },
  secondaryLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  remove: {
    paddingHorizontal: spacing.s5,
    paddingVertical: spacing.s3,
  },
  removeLabel: {
    // Destructive action in coral, not red (DESIGN §9). Coral gives
    // the action the warmth of "care needed" without any alarm.
    color: colors.coral[400],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
