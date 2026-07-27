import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import { useHelmFonts } from '@/theme/fonts';
import { colors, effects, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 1 — birthdate and life expectancy.
 *
 * The birthdate uses the platform native date picker: on Android via
 * `DateTimePickerAndroid.open()` (imperative modal), on iOS via an
 * inline spinner shown inside a modal sheet with a Done control. Both
 * routes converge on the same `onPick(date)` callback so state
 * management stays flat. A tap on the field opens the picker; the
 * field itself reads as a data value in mono.
 *
 * On submit, the profile is written locally before the reveal so
 * refresh from any point can recover it, then params are handed to
 * the reveal for immediacy.
 */

const DEFAULT_LIFE_EXPECTANCY = 75;
const MIN_YEAR = 1900;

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

const formatBirthdate = (d: Date): string => {
  const month = monthNames[d.getMonth()];
  const day = d.getDate();
  const year = d.getFullYear();
  return `${month} ${day}, ${year}`;
};

export default function OnboardingBirthdate() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [birthdate, setBirthdate] = useState<Date | null>(null);
  const [lifeExpectancyStr, setLifeExpectancyStr] = useState(String(DEFAULT_LIFE_EXPECTANCY));
  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const today = new Date();
  const initialDate = birthdate ?? new Date(today.getFullYear() - 30, 0, 1);

  const openPicker = () => {
    setError(null);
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

  const submit = async () => {
    if (!birthdate) {
      setError('Choose your birthdate.');
      return;
    }
    const le = Number(lifeExpectancyStr);
    if (!Number.isInteger(le) || le < 30 || le > 120) {
      setError('Life expectancy should be between 30 and 120.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      // Store the birthdate as UTC midnight of the same Y/M/D — the
      // seasons math treats birthdates as calendar days, so any local
      // time-of-day would round-trip inconsistently across timezones.
      const utc = new Date(
        Date.UTC(birthdate.getFullYear(), birthdate.getMonth(), birthdate.getDate()),
      );
      const db = await openDb();
      await db.profile.upsert({ birthdate: utc, lifeExpectancy: le });
      router.replace({
        pathname: '/onboarding/reveal',
        params: { birthdate: String(utc.getTime()), lifeExpectancy: String(le) },
      });
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.prompt}>When were you born?</Text>
        <Text style={styles.help}>Only your device sees this.</Text>
        <Pressable
          onPress={openPicker}
          style={({ pressed }) => [styles.dateField, pressed && styles.pressed]}
        >
          <Text style={birthdate ? styles.dateValue : styles.datePlaceholder}>
            {birthdate ? formatBirthdate(birthdate) : 'Choose your birthdate'}
          </Text>
        </Pressable>

        <Text style={[styles.prompt, styles.secondPrompt]}>How long do you plan to live?</Text>
        <Text style={styles.help}>Years. Adjust if you have a reason to.</Text>
        <TextInput
          value={lifeExpectancyStr}
          onChangeText={setLifeExpectancyStr}
          placeholder="75"
          placeholderTextColor={colors.ink[500]}
          keyboardType="number-pad"
          style={styles.input}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <Pressable
        onPress={submit}
        disabled={saving}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Text style={styles.actionLabel}>{saving ? 'Working' : 'See what this looks like'}</Text>
      </Pressable>

      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosPickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIosPickerOpen(false)}
        >
          <View style={styles.iosSheetBackdrop}>
            <View style={styles.iosSheet}>
              <View style={styles.iosSheetHeader}>
                <Pressable
                  onPress={() => setIosPickerOpen(false)}
                  style={({ pressed }) => [styles.iosSheetAction, pressed && styles.pressed]}
                >
                  <Text style={styles.iosSheetActionLabel}>Done</Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
    paddingHorizontal: spacing.gutter,
    justifyContent: 'space-between',
    paddingBottom: spacing.hero,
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
  secondPrompt: {
    marginTop: spacing.hero,
  },
  help: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s3,
  },
  dateField: {
    marginTop: spacing.s5,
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
  input: {
    color: colors.ink[900],
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
    marginTop: spacing.s5,
  },
  error: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s6,
  },
  action: {
    backgroundColor: colors.sun[500],
    borderRadius: radii.pill,
    paddingVertical: spacing.s5,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  actionLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  iosSheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: effects.overlay,
  },
  iosSheet: {
    backgroundColor: colors.foam[0],
    paddingBottom: spacing.s6,
  },
  iosSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.s3,
  },
  iosSheetAction: {
    paddingVertical: spacing.s2,
    paddingHorizontal: spacing.s3,
  },
  iosSheetActionLabel: {
    color: colors.sun[500],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
});
