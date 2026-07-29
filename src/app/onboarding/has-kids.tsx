import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding gate — do you have children?
 *
 * Sits between the counter reveal and the add-kids screen. The kids
 * flow previously assumed everyone was a parent, which is a tender
 * assumption to make in an app about the water ahead. Two big warm
 * tap-cards, no form field, no small print (DESIGN §8, §11.5).
 *
 * Yes → carries the parent params on to the existing add-kids screen
 * → weekends-left reveal → North Star.
 * Not right now → writes `hasKids: false` (and an empty kids array so
 * the kids screen has nothing to reveal even if reached directly)
 * → jumps straight to North Star.
 *
 * The answer is stored on the profile row (`profile.has_kids`) so a
 * future settings surface can offer an "add children" affordance
 * only to users who said no, without re-prompting anyone else.
 */

export default function OnboardingHasKids() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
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

  const choose = async (hasKids: boolean) => {
    if (!parentBirthdate || !parentLifeExpectancy) {
      setError('Something got lost. Go back and start again.');
      return;
    }
    setSaving(true);
    try {
      const db = await openDb();
      if (hasKids) {
        // Record the yes so a returning user isn't re-asked, then hand
        // off to the existing add-kids screen with the same params it
        // has always taken.
        await db.profile.upsert({
          birthdate: parentBirthdate,
          lifeExpectancy: parentLifeExpectancy,
          hasKids: true,
        });
        router.replace({
          pathname: '/onboarding/kids',
          params: {
            birthdate: String(parentBirthdate.getTime()),
            lifeExpectancy: String(parentLifeExpectancy),
          },
        });
        return;
      }
      // No: skip kids + weekends entirely, land on North Star. Kids is
      // set to [] explicitly so nothing downstream renders a stale list.
      await db.profile.upsert({
        birthdate: parentBirthdate,
        lifeExpectancy: parentLifeExpectancy,
        kids: [],
        hasKids: false,
      });
      router.replace('/onboarding/north-star');
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  };

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.prompt}>Any children in your world?</Text>
        <Text style={styles.help}>
          If yes, Helm will count the weekends ahead with each of them.
        </Text>

        <View style={styles.choices}>
          <Pressable
            onPress={() => choose(true)}
            disabled={saving}
            style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          >
            <Text style={styles.choiceLabel}>Yes</Text>
          </Pressable>
          <Pressable
            onPress={() => choose(false)}
            disabled={saving}
            style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          >
            <Text style={styles.choiceLabel}>Not right now</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
    paddingHorizontal: spacing.gutter,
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
  choices: {
    marginTop: spacing.hero,
    gap: spacing.s4,
  },
  choice: {
    // Soft white card on the bright ground, brass-hairline bezel per
    // DESIGN §7 — a tap target that reads as considered, not as a
    // form option. Both choices are equal weight; neither is "correct."
    backgroundColor: colors.foam[0],
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.sea[200],
    paddingVertical: spacing.s6,
    paddingHorizontal: spacing.s6,
    alignItems: 'center',
    shadowColor: colors.ink[900],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 1,
  },
  choiceLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  pressed: {
    opacity: 0.85,
  },
  error: {
    marginTop: spacing.s6,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
