import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CURATED_WAYPOINTS, type CuratedWaypoint } from '@/lib/curated/waypoints';
import { openDb } from '@/lib/db';
import type { NorthStar } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 6 — waypoints.
 *
 * A handful of meaningful marks the user wants to steer toward on the
 * way to their North Star. The AI generator that ships with the paid
 * First Mate slots in here later; for now the curated library from
 * `lib/curated/waypoints` provides the tap targets so a free user
 * still finishes onboarding with a chart populated in their own voice.
 *
 * §11.5 tap-don't-type: chips are the primary path. A single opt-in
 * "Write your own" text field opens for the unusual case where nothing
 * in the list quite says it — same pattern the home composer uses.
 *
 * The Set button is disabled until at least one chip is chosen or the
 * custom field carries something. On submit, each selection becomes a
 * waypoint row linked to the active North Star.
 */

export default function OnboardingWaypoints() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [northStar, setNorthStar] = useState<NorthStar | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const db = await openDb();
      setNorthStar(await db.northStar.getActive());
    })();
  }, []);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const trimmedCustom = customText.trim();
  const canSubmit = selected.size > 0 || trimmedCustom.length > 0;

  const submit = async () => {
    if (!northStar) {
      setError('No North Star found. Go back and set one.');
      return;
    }
    setSaving(true);
    try {
      const db = await openDb();
      // Preserve the order the chips appear in the curated list so the
      // Chart lays them out predictably. Custom entries go last.
      for (const w of CURATED_WAYPOINTS) {
        if (selected.has(w.id)) {
          await db.waypoints.create({ northStarId: northStar.id, label: w.label });
        }
      }
      if (trimmedCustom.length > 0) {
        await db.waypoints.create({ northStarId: northStar.id, label: trimmedCustom });
      }
      router.replace('/onboarding/paywall');
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          <Text style={styles.prompt}>Where do you point?</Text>
          <Text style={styles.help}>
            A handful of marks worth steering toward on the way to your North Star. Each day
            you&apos;ll add one small step toward one. Tap what fits.
          </Text>

          <View style={styles.chipWrap}>
            {CURATED_WAYPOINTS.map((w) => (
              <WaypointOption
                key={w.id}
                waypoint={w}
                active={selected.has(w.id)}
                onPress={() => toggle(w.id)}
              />
            ))}
          </View>

          {customOpen ? (
            <TextInput
              value={customText}
              onChangeText={setCustomText}
              placeholder="In your own words"
              placeholderTextColor={colors.ink[500]}
              style={styles.customInput}
              autoFocus
            />
          ) : (
            <Pressable
              onPress={() => setCustomOpen(true)}
              style={({ pressed }) => [styles.customToggle, pressed && styles.pressed]}
            >
              <Text style={styles.customToggleLabel}>+ Write your own</Text>
            </Pressable>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={submit}
          disabled={saving || !canSubmit}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            (saving || !canSubmit) && styles.disabled,
          ]}
        >
          <Text style={styles.primaryLabel}>{saving ? 'Working' : 'Set your waypoints'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function WaypointOption({
  waypoint,
  active,
  onPress,
}: {
  waypoint: CuratedWaypoint;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{waypoint.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section,
  },
  body: {
    marginTop: spacing.hero,
  },
  prompt: {
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  help: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s3,
    marginBottom: spacing.section,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  chip: {
    paddingHorizontal: spacing.s5,
    paddingVertical: spacing.s3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
    backgroundColor: colors.foam[0],
  },
  chipActive: {
    borderColor: colors.sun[500],
    borderWidth: 2,
    // Compensate for the +1px border so the chip doesn't jump.
    paddingHorizontal: spacing.s5 - 1,
    paddingVertical: spacing.s3 - 1,
  },
  chipLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  chipLabelActive: {
    // Small text sits on the chip's white fill, not on gold — DESIGN §7
    // says small text goes on ink, so keep the label ink even when the
    // border promotes to sun.500.
    color: colors.ink[900],
  },
  customToggle: {
    marginTop: spacing.section,
    paddingVertical: spacing.s3,
    alignSelf: 'flex-start',
  },
  customToggleLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  customInput: {
    marginTop: spacing.section,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: 19,
    lineHeight: 28,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
  },
  error: {
    marginTop: spacing.s6,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  footer: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.hero,
    paddingTop: spacing.s4,
  },
  primary: {
    backgroundColor: colors.sun[500],
    borderRadius: radii.pill,
    paddingVertical: spacing.s5,
    alignItems: 'center',
  },
  primaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
});
