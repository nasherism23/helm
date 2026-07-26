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
 * This is the app's first Paper surface. The material change is
 * deliberate: you are writing, not reading, so the ground shifts
 * from sea to chart stock (DESIGN §1). The transition between the
 * reveal and this screen is a 400ms cross-dissolve per §5, configured
 * at the stack level in `_layout.tsx`.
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
      router.replace('/');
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
          placeholderTextColor={colors.paper.textDim}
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
    backgroundColor: colors.paper.background,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section,
    justifyContent: 'space-between',
  },
  body: {
    marginTop: spacing.section * 2,
  },
  prompt: {
    color: colors.paper.text,
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  help: {
    color: colors.paper.textDim,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s2,
  },
  input: {
    color: colors.paper.text,
    fontFamily: typography.body.family,
    fontSize: 22,
    lineHeight: 30,
    borderBottomWidth: 1,
    borderBottomColor: colors.paper.rule,
    paddingVertical: spacing.s3,
    marginTop: spacing.s6,
    minHeight: 80,
  },
  error: {
    color: colors.paper.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s5,
  },
  action: {
    backgroundColor: colors.paper.text,
    borderRadius: radii.card,
    paddingVertical: spacing.s5,
    alignItems: 'center',
  },
  actionPressed: {
    opacity: 0.7,
  },
  actionLabel: {
    color: colors.paper.background,
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
});
