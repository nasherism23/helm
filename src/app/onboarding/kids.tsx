import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { Kid } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, effects, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 3 — kids (optional).
 *
 * A guilt-free, fully tap-driven pass. Each kid is (label, birthdate);
 * the user picks a label from a small chip set and a birthdate through
 * the same native picker birthdate.tsx uses. No text entry, no required
 * fields, and Skip is a first-class outcome — not a smaller sibling of
 * Continue.
 *
 * The parent birthdate + life expectancy travel through as params so
 * `profile.upsert` here doesn't wipe them (it overwrites the whole
 * row); nothing is written to `profile.kids` until the user leaves.
 *
 * Routing branches on the kids array: 1+ kids → weekends-left reveal;
 * none → straight to north-star. The weekends screen's math skips kids
 * already 18+, so no filtering here.
 */

const KID_LABEL_OPTIONS = ['Kid', 'Daughter', 'Son', 'Niece', 'Nephew'] as const;
type KidLabel = (typeof KID_LABEL_OPTIONS)[number];

const MIN_YEAR = 1990;
const DEFAULT_KID_YEARS_AGO = 8;

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const formatKidBirthdate = (d: Date): string => {
  const month = monthNames[d.getMonth()];
  return `${month} ${d.getDate()}, ${d.getFullYear()}`;
};

// If the user picks "Kid" three times we end up with three "Kid" entries,
// which is technically legal but reads badly on the weekends screen.
// Auto-number colliding labels so they render as "Kid", "Kid 2", "Kid 3".
const uniqueLabelFor = (chosen: KidLabel, existing: readonly Kid[]): string => {
  const taken = new Set(existing.map((k) => k.label));
  if (!taken.has(chosen)) return chosen;
  for (let i = 2; i < 20; i += 1) {
    const candidate = `${chosen} ${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return chosen;
};

export default function OnboardingKids() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [kids, setKids] = useState<Kid[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const params = useLocalSearchParams<{
    birthdate?: string;
    lifeExpectancy?: string;
  }>();
  const parentBirthdate = useMemo(() => {
    const ms = Number(params.birthdate);
    return Number.isFinite(ms) && ms > 0 ? new Date(ms) : null;
  }, [params.birthdate]);
  const parentLifeExpectancy = useMemo(() => {
    const n = Number(params.lifeExpectancy);
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [params.lifeExpectancy]);

  const addKid = (kid: Kid) => setKids((prev) => [...prev, kid]);

  const removeKid = (index: number) => {
    Alert.alert('Remove this kid?', 'You can add them again in a moment.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'default',
        onPress: () => setKids((prev) => prev.filter((_, i) => i !== index)),
      },
    ]);
  };

  const submit = async () => {
    if (!parentBirthdate || !parentLifeExpectancy) {
      // Missing onboarding params — shouldn't happen when reached via the
      // normal reveal flow, but if it does, guide the user back to start
      // rather than swallow the error silently.
      setError('Something got lost. Go back and start again.');
      return;
    }
    setSaving(true);
    try {
      const db = await openDb();
      await db.profile.upsert({
        birthdate: parentBirthdate,
        lifeExpectancy: parentLifeExpectancy,
        kids,
      });
      router.replace(kids.length > 0 ? '/onboarding/weekends-left' : '/onboarding/north-star');
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  const continueLabel = kids.length > 0 ? 'Continue' : 'Skip';

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          <Text style={styles.prompt}>Any kids?</Text>
          <Text style={styles.help}>
            Add each one and Helm will count the weekends ahead. Skip if there aren&apos;t any.
          </Text>

          {kids.map((kid, i) => (
            <KidCard key={`${kid.label}-${i}`} kid={kid} onRemove={() => removeKid(i)} />
          ))}

          <Pressable
            onPress={() => setSheetOpen(true)}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <Text style={styles.addButtonLabel}>
              {kids.length === 0 ? 'Add a kid' : 'Add another'}
            </Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={submit}
          disabled={saving}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        >
          <Text style={styles.primaryLabel}>{saving ? 'Working' : continueLabel}</Text>
        </Pressable>
      </View>

      <AddKidSheet
        visible={sheetOpen}
        existing={kids}
        onDismiss={() => setSheetOpen(false)}
        onAdd={(kid) => {
          addKid(kid);
          setSheetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

function KidCard({ kid, onRemove }: { kid: Kid; onRemove: () => void }) {
  return (
    <Pressable
      onPress={onRemove}
      style={({ pressed }) => [styles.kidCard, pressed && styles.kidCardPressed]}
    >
      <Text style={styles.kidLabel}>{kid.label}</Text>
      <Text style={styles.kidBirthdate}>{formatKidBirthdate(kid.birthdate)}</Text>
    </Pressable>
  );
}

function AddKidSheet({
  visible,
  existing,
  onDismiss,
  onAdd,
}: {
  visible: boolean;
  existing: readonly Kid[];
  onDismiss: () => void;
  onAdd: (kid: Kid) => void;
}) {
  const today = new Date();
  const [labelChoice, setLabelChoice] = useState<KidLabel>('Kid');
  const [birthdate, setBirthdate] = useState<Date | null>(null);
  const [iosPickerOpen, setIosPickerOpen] = useState(false);

  const initialDate = birthdate ?? new Date(today.getFullYear() - DEFAULT_KID_YEARS_AGO, 0, 1);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initialDate,
        mode: 'date',
        maximumDate: today,
        minimumDate: new Date(MIN_YEAR, 0, 1),
        onChange: (event: DateTimePickerEvent, selected?: Date) => {
          if (event.type === 'set' && selected) setBirthdate(selected);
        },
      });
      return;
    }
    setIosPickerOpen(true);
  };

  const onIosChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (selected) setBirthdate(selected);
  };

  const commit = () => {
    if (!birthdate) return;
    const utc = new Date(
      Date.UTC(birthdate.getFullYear(), birthdate.getMonth(), birthdate.getDate()),
    );
    onAdd({ label: uniqueLabelFor(labelChoice, existing), birthdate: utc });
    // Reset for next add.
    setLabelChoice('Kid');
    setBirthdate(null);
  };

  const cancel = () => {
    setLabelChoice('Kid');
    setBirthdate(null);
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cancel}
      statusBarTranslucent
    >
      <View style={styles.sheetBackdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetPrompt}>Who&apos;s this?</Text>
          <View style={styles.chipRow}>
            {KID_LABEL_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setLabelChoice(option)}
                style={({ pressed }) => [
                  styles.chip,
                  labelChoice === option && styles.chipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.chipLabel, labelChoice === option && styles.chipLabelActive]}>
                  {option}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.sheetPrompt, styles.sheetPromptSecond]}>When were they born?</Text>
          <Pressable
            onPress={openPicker}
            style={({ pressed }) => [styles.dateField, pressed && styles.pressed]}
          >
            <Text style={birthdate ? styles.dateValue : styles.datePlaceholder}>
              {birthdate ? formatKidBirthdate(birthdate) : 'Pick a date'}
            </Text>
          </Pressable>

          <View style={styles.sheetActions}>
            <Pressable
              onPress={cancel}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={commit}
              disabled={!birthdate}
              style={({ pressed }) => [
                styles.primary,
                styles.primaryInRow,
                pressed && styles.pressed,
                !birthdate && styles.disabled,
              ]}
            >
              <Text style={styles.primaryLabel}>Add</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosPickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIosPickerOpen(false)}
        >
          <View style={styles.iosPickerBackdrop}>
            <View style={styles.iosPickerSheet}>
              <View style={styles.iosPickerHeader}>
                <Pressable
                  onPress={() => setIosPickerOpen(false)}
                  style={({ pressed }) => [styles.iosPickerDone, pressed && styles.pressed]}
                >
                  <Text style={styles.iosPickerDoneLabel}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={initialDate}
                mode="date"
                display="spinner"
                maximumDate={today}
                minimumDate={new Date(MIN_YEAR, 0, 1)}
                onChange={onIosChange}
                textColor={colors.ink[900]}
                themeVariant="light"
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </Modal>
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
    marginTop: spacing.hero * 1.5,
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
    marginBottom: spacing.hero,
  },
  kidCard: {
    marginBottom: spacing.s4,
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
  kidCardPressed: {
    opacity: 0.85,
  },
  kidLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  kidBirthdate: {
    marginTop: spacing.s2,
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    textTransform: typography.data.textTransform,
  },
  addButton: {
    marginTop: spacing.s4,
    paddingVertical: spacing.s5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
    alignItems: 'center',
  },
  addButtonLabel: {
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
  primaryInRow: {
    flex: 1,
  },
  primaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  secondary: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
    paddingVertical: spacing.s5,
    paddingHorizontal: spacing.s6,
    alignItems: 'center',
    flex: 1,
  },
  secondaryLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
  error: {
    marginTop: spacing.s6,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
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
  sheetPrompt: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
    marginBottom: spacing.s4,
  },
  sheetPromptSecond: {
    marginTop: spacing.section,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  chip: {
    paddingHorizontal: spacing.s5,
    paddingVertical: spacing.s3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
  },
  chipActive: {
    borderColor: colors.sun[500],
    backgroundColor: colors.sky[50],
  },
  chipLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  chipLabelActive: {
    color: colors.ink[900],
  },
  dateField: {
    paddingVertical: spacing.s4,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
  },
  dateValue: {
    color: colors.ink[900],
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
  },
  datePlaceholder: {
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
  },
  sheetActions: {
    marginTop: spacing.section,
    flexDirection: 'row',
    gap: spacing.s4,
  },
  iosPickerBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: effects.overlay,
  },
  iosPickerSheet: {
    backgroundColor: colors.foam[0],
    paddingBottom: spacing.s6,
  },
  iosPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.s3,
  },
  iosPickerDone: {
    paddingVertical: spacing.s2,
    paddingHorizontal: spacing.s3,
  },
  iosPickerDoneLabel: {
    color: colors.sun[500],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
});
