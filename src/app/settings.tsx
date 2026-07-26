import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { Profile } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { accents, colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Settings — DESIGN §6 / AGENTS §9.
 *
 * Plain list, no icons. Includes daily prompt time editing, `Export
 * your log` (a JSON snapshot of every table sent through the share
 * sheet), and `Delete everything` — rendered in `fog`, not red,
 * because this app has no red and drift is weather, not an error.
 * The destructive action confirms in plain words, not a scary modal.
 */

export default function Settings() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [promptTime, setPromptTime] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const db = await openDb();
    const p = await db.profile.get();
    setProfile(p);
    setPromptTime(p?.dailyPromptTime ?? '06:00');
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const savePromptTime = async () => {
    if (!profile) return;
    if (!/^\d{2}:\d{2}$/.test(promptTime)) {
      setStatus('Prompt time should look like 07:30.');
      return;
    }
    setSaving(true);
    try {
      const db = await openDb();
      await db.profile.upsert({
        birthdate: profile.birthdate,
        lifeExpectancy: profile.lifeExpectancy,
        kids: profile.kids,
        dailyPromptTime: promptTime,
      });
      setStatus('Prompt time saved.');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const exportLog = async () => {
    setStatus(null);
    try {
      const db = await openDb();
      const snapshot = await db.exportAll();
      const file = new File(Paths.cache, `helm-export-${Date.now()}.json`);
      file.create();
      file.write(JSON.stringify(snapshot, null, 2));
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        setStatus('Sharing isn’t available on this device.');
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Helm export',
        UTI: 'public.json',
      });
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Export failed.');
    }
  };

  const deleteEverything = () => {
    Alert.alert(
      'Delete everything',
      'This clears your profile, headings, degrees, and every log entry from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const db = await openDb();
            await db.deleteAll();
            router.replace('/onboarding/birthdate');
          },
        },
      ],
    );
  };

  if (!loaded || !profile) return <SafeAreaView style={styles.screen} />;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
              <Text style={styles.backLabel}>Back</Text>
            </Pressable>
          </Link>
        </View>

        <Text style={styles.sectionLabel}>Prompt time</Text>
        <TextInput
          value={promptTime}
          onChangeText={setPromptTime}
          placeholder="07:30"
          placeholderTextColor={colors.instrument.textDim}
          keyboardType="numbers-and-punctuation"
          style={styles.input}
        />
        <Pressable
          onPress={savePromptTime}
          disabled={saving}
          style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryLabel}>{saving ? 'Saving' : 'Save prompt time'}</Text>
        </Pressable>

        <Text style={[styles.sectionLabel, styles.spaced]}>Your data</Text>
        <Pressable
          onPress={exportLog}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>Export your log</Text>
          <Text style={styles.rowHint}>Sends a JSON snapshot through the share sheet.</Text>
        </Pressable>
        <Pressable
          onPress={deleteEverything}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={[styles.rowLabel, styles.destructive]}>Delete everything</Text>
          <Text style={styles.rowHint}>Clears every table on this device. Cannot be undone.</Text>
        </Pressable>

        {status ? <Text style={styles.status}>{status}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.instrument.background,
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section * 2,
  },
  header: {
    paddingTop: spacing.s3,
    paddingBottom: spacing.section,
  },
  back: {
    paddingVertical: spacing.s3,
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.75,
  },
  backLabel: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  sectionLabel: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    marginBottom: spacing.s4,
  },
  spaced: {
    marginTop: spacing.hero,
  },
  input: {
    color: colors.instrument.text,
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
    borderBottomWidth: 1,
    borderBottomColor: colors.instrument.border,
    paddingVertical: spacing.s4,
  },
  secondaryAction: {
    marginTop: spacing.s5,
    alignSelf: 'flex-start',
    paddingVertical: spacing.s4,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.instrument.border,
  },
  secondaryLabel: {
    color: colors.instrument.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  row: {
    paddingVertical: spacing.s6,
    borderTopWidth: 1,
    borderTopColor: colors.instrument.border,
  },
  rowLabel: {
    color: colors.instrument.text,
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  destructive: {
    color: accents.fog,
  },
  rowHint: {
    marginTop: spacing.s1,
    color: colors.instrument.textDim,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  status: {
    marginTop: spacing.section,
    color: colors.instrument.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
