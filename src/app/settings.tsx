import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { Profile } from '@/lib/db/types';
import { buildLogPdfHtml } from '@/lib/pdf';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Settings — DESIGN §6 / AGENTS §9.
 *
 * Plain list, no icons. Includes daily prompt time editing, two data
 * exports (a readable PDF and a complete JSON backup), and `Delete
 * everything` — rendered in `coral.400`, not red, because this app has
 * no red anywhere; coral gives the action the warmth of "care needed"
 * without the alarm of red. Confirms in plain warm words on the native
 * Alert with the default (non-destructive) button style so iOS doesn't
 * repaint it red on our behalf.
 *
 * The PDF is for reading, printing, and keeping — a brand surface. The
 * JSON export is the restorable backup — same shape as `ExportSnapshot`,
 * suitable for moving to another device.
 *
 * Both exports write a branded, dated file (`Helm-Log-YYYY-MM-DD.pdf`,
 * `Helm-Backup-YYYY-MM-DD.json`) to the app's document directory before
 * offering to share. On Android under scoped storage we can't silently
 * drop a file into `/Downloads` without SAF; the share sheet's built-in
 * `Save to Files` / `Save to Downloads` is the practical route for
 * getting the file into a user-visible place.
 */

const pad2 = (n: number): string => n.toString().padStart(2, '0');
const filenameDate = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

// On Android, the app's document directory is not user-visible in a
// file manager without SAF; the honest thing to say is that the file
// exists and can be shared out. iOS Files can show it if
// `UIFileSharingEnabled` is set, but we don't rely on that here.
const savedStatus =
  Platform.OS === 'android'
    ? 'Saved on this device. Use the share sheet to keep a copy in Files or Downloads.'
    : 'Saved on this device. Use the share sheet to keep a copy anywhere.';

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

  const saveReadableCopy = async () => {
    setStatus(null);
    try {
      const db = await openDb();
      const snapshot = await db.exportAll();
      const now = new Date();
      const html = buildLogPdfHtml(snapshot, now);
      // Take the PDF as base64 from Print rather than moving Print's
      // temp file into place. The previous move()-based approach could
      // race with WebView's PDF flush on Android and hand the share
      // sheet a zero-byte file with the correct name — the share sheet
      // showed `Helm-Log-...pdf` but the emailed copy wouldn't open.
      // Writing the bytes ourselves eliminates that race and any
      // cross-partition rename weirdness between cache and files.
      const printed = await Print.printToFileAsync({ html, base64: true });
      if (!printed.base64 || printed.base64.length === 0) {
        throw new Error('The PDF came back empty. Try again.');
      }
      const destination = new File(Paths.document, `Helm-Log-${filenameDate(now)}.pdf`);
      destination.create({ overwrite: true });
      destination.write(printed.base64, { encoding: 'base64' });
      if (destination.size === 0) {
        throw new Error('The PDF didn’t save. Try again.');
      }
      // Best-effort clean-up of Print's temp file so we don't leak in
      // the app's cache dir over time.
      try {
        new File(printed.uri).delete();
      } catch {
        // no-op — the OS will reclaim the cache dir on its own schedule.
      }

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        setStatus(savedStatus);
        return;
      }
      await Sharing.shareAsync(destination.uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Helm — your log',
        UTI: 'com.adobe.pdf',
      });
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Save failed.');
    }
  };

  const backUpData = async () => {
    setStatus(null);
    try {
      const db = await openDb();
      const snapshot = await db.exportAll();
      const now = new Date();
      // Written to the document dir (not cache) so an interrupted or
      // deferred share still leaves a real backup on disk.
      const file = new File(Paths.document, `Helm-Backup-${filenameDate(now)}.json`);
      file.create({ overwrite: true });
      file.write(JSON.stringify(snapshot, null, 2));
      if (file.size === 0) {
        throw new Error('The backup didn’t save. Try again.');
      }
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        setStatus(savedStatus);
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Helm — full backup',
        UTI: 'public.json',
      });
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Backup failed.');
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
          // 'default' rather than 'destructive' so iOS doesn't repaint
          // this button red — Helm has no red anywhere (DESIGN §9).
          style: 'default',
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
          placeholderTextColor={colors.ink[500]}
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
          onPress={saveReadableCopy}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>Save a readable copy</Text>
          <Text style={styles.rowHint}>
            A printable PDF of your North Star, headings, season stats, and every log entry.
          </Text>
        </Pressable>
        <Pressable
          onPress={backUpData}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>Back up your data</Text>
          <Text style={styles.rowHint}>
            A complete backup you can keep safe or restore on another device.
          </Text>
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
    backgroundColor: colors.sky[50],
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
  spaced: {
    marginTop: spacing.hero,
  },
  input: {
    color: colors.ink[900],
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
    borderBottomWidth: 1,
    borderBottomColor: colors.sea[200],
    paddingVertical: spacing.s4,
  },
  secondaryAction: {
    marginTop: spacing.s5,
    alignSelf: 'flex-start',
    paddingVertical: spacing.s4,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sea[200],
  },
  secondaryLabel: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  row: {
    paddingVertical: spacing.s6,
    borderTopWidth: 1,
    borderTopColor: colors.sea[200],
  },
  rowLabel: {
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  destructive: {
    // DESIGN §6: destructive action in drift/coral, never red. Coral
    // gives the action just enough warmth to signal "care needed."
    color: colors.coral[400],
  },
  rowHint: {
    marginTop: spacing.s1,
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  status: {
    marginTop: spacing.section,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
