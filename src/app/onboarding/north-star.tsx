import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 3 — the North Star.
 *
 * A calm, inviting input on the bright ground — you're naming your
 * dream (DESIGN §6). This is one of the few places where an open text
 * field is right: the North Star is uniquely personal and can't be
 * suggested from a chip list without cheapening it. The placeholder
 * shows form, not content, so the user still has an example to pattern
 * against rather than a blank void (§11.5 spirit).
 *
 * Only one North Star exists at a time locally; `northStar.set()`
 * updates the current one and preserves the original `created_at`.
 */

export default function OnboardingNorthStar() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError('A few words is plenty. Ten or so is a good place to start.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const db = await openDb();
      await db.northStar.set(trimmed);
      router.replace('/onboarding/waypoints');
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.prompt}>The life you want.</Text>
        <Text style={styles.help}>One line. In your own words.</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Live near water. Be a father my kids trust."
          placeholderTextColor={colors.ink[500]}
          multiline
          style={styles.input}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <Pressable
        onPress={submit}
        disabled={saving}
        style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      >
        <Text style={styles.actionLabel}>{saving ? 'Working' : 'Set your North Star'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.hero,
    justifyContent: 'space-between',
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
  },
  input: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: 22,
    lineHeight: 30,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
    marginTop: spacing.hero,
    minHeight: 96,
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
  actionPressed: {
    opacity: 0.75,
  },
  actionLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
});
