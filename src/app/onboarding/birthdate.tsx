import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 1 — birthdate and life expectancy.
 *
 * DESIGN §6 stipulates a minimal input surface with no chrome and no
 * flourish; the counter that follows is where the effort is spent. On
 * submit, the profile is written locally before the reveal so refresh
 * from any point can recover it, then params are handed to the reveal
 * for immediacy.
 */

const DEFAULT_LIFE_EXPECTANCY = 75;

export default function OnboardingBirthdate() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [birthdateStr, setBirthdateStr] = useState('');
  const [lifeExpectancyStr, setLifeExpectancyStr] = useState(String(DEFAULT_LIFE_EXPECTANCY));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const bd = parseBirthdate(birthdateStr);
    const le = Number(lifeExpectancyStr);
    if (!bd) {
      setError('Enter a birthdate as YYYY-MM-DD.');
      return;
    }
    if (!Number.isInteger(le) || le < 30 || le > 120) {
      setError('Life expectancy should be between 30 and 120.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const db = await openDb();
      await db.profile.upsert({ birthdate: bd, lifeExpectancy: le });
      router.replace({
        pathname: '/onboarding/reveal',
        params: { birthdate: String(bd.getTime()), lifeExpectancy: String(le) },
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
        <TextInput
          value={birthdateStr}
          onChangeText={setBirthdateStr}
          placeholder="1991-04-12"
          placeholderTextColor={colors.instrument.textDim}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
          style={styles.input}
        />
        <Text style={[styles.prompt, styles.secondPrompt]}>How long do you plan to live?</Text>
        <Text style={styles.help}>Years. Adjust if you have a reason to.</Text>
        <TextInput
          value={lifeExpectancyStr}
          onChangeText={setLifeExpectancyStr}
          placeholder="75"
          placeholderTextColor={colors.instrument.textDim}
          keyboardType="number-pad"
          style={styles.input}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <Pressable
        onPress={submit}
        disabled={saving}
        style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      >
        <Text style={styles.actionLabel}>{saving ? 'Working' : 'See what this looks like'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const parseBirthdate = (s: string): Date | null => {
  const trimmed = s.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1) return null;
  if (parsed.getTime() > Date.now()) return null;
  return parsed;
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.instrument.background,
    paddingHorizontal: spacing.gutter,
    justifyContent: 'space-between',
    paddingBottom: spacing.section,
  },
  body: {
    marginTop: spacing.section * 2,
  },
  prompt: {
    color: colors.instrument.text,
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  secondPrompt: {
    marginTop: spacing.section,
  },
  help: {
    color: colors.instrument.textDim,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s2,
  },
  input: {
    color: colors.instrument.text,
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
    borderBottomWidth: 1,
    borderBottomColor: colors.instrument.border,
    paddingVertical: spacing.s3,
    marginTop: spacing.s4,
  },
  error: {
    color: colors.instrument.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s5,
  },
  action: {
    backgroundColor: colors.instrument.surface,
    borderRadius: radii.card,
    paddingVertical: spacing.s5,
    alignItems: 'center',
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
});
