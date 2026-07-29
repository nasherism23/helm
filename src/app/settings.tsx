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
import type { ExportSnapshot, Profile } from '@/lib/db/types';
import { buildLogPdfHtml } from '@/lib/pdf';
import { saveToDeviceAndroid, utf8ToBase64 } from '@/lib/saveToDevice';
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
 * The PDF is a brand surface for reading, printing, and keeping. The
 * JSON export is the restorable backup — same shape as `ExportSnapshot`,
 * suitable for moving to another device.
 *
 * Save flow branches on platform:
 * - **Android** uses the Storage Access Framework (`expo-file-system`
 *   legacy `StorageAccessFramework`) to drop the file directly into a
 *   folder the user picks. The granted directory URI is persisted in
 *   `prefs.json` so subsequent saves land in the same place without a
 *   picker. A separate `Send` row wraps the share sheet for email /
 *   cloud upload flows.
 * - **iOS** uses the share sheet (`expo-sharing`) which surfaces
 *   `Save to Files` alongside every messaging / mail target, so a
 *   single `Save a readable copy` row covers both save and send.
 */

const pad2 = (n: number): string => n.toString().padStart(2, '0');
const filenameDate = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const PDF_MIME = 'application/pdf';
const JSON_MIME = 'application/json';

type PdfExport = { filename: string; base64: string; tempUri: string };
type JsonExport = { filename: string; base64: string; text: string };

async function buildPdfExport(now: Date): Promise<PdfExport> {
  const db = await openDb();
  const snapshot = await db.exportAll();
  const html = buildLogPdfHtml(snapshot, now);
  const printed = await Print.printToFileAsync({ html, base64: true });
  if (!printed.base64 || printed.base64.length === 0) {
    throw new Error('The PDF came back empty. Try again.');
  }
  return {
    filename: `Helm-Log-${filenameDate(now)}.pdf`,
    base64: printed.base64,
    tempUri: printed.uri,
  };
}

async function buildJsonExport(now: Date): Promise<JsonExport> {
  const db = await openDb();
  const snapshot: ExportSnapshot = await db.exportAll();
  const text = JSON.stringify(snapshot, null, 2);
  return {
    filename: `Helm-Backup-${filenameDate(now)}.json`,
    base64: utf8ToBase64(text),
    text,
  };
}

function deleteQuietly(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // No-op — best-effort cleanup of temp artefacts; the OS reclaims
    // the cache dir on its own schedule if this fails.
  }
}

// iOS path: write into the app document dir under the branded name and
// hand the URI to expo-sharing. `Save to Files` lives inside that share
// sheet, so one action covers save + send.
async function shareFileiOS(input: {
  filename: string;
  base64: string;
  mimeType: string;
  uti: string;
  dialogTitle: string;
}): Promise<'shared' | 'unavailable'> {
  const destination = new File(Paths.document, input.filename);
  destination.create({ overwrite: true });
  destination.write(input.base64, { encoding: 'base64' });
  if (destination.size === 0) {
    throw new Error('The file didn’t save. Try again.');
  }
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) return 'unavailable';
  await Sharing.shareAsync(destination.uri, {
    mimeType: input.mimeType,
    dialogTitle: input.dialogTitle,
    UTI: input.uti,
  });
  return 'shared';
}

export default function Settings() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [promptTime, setPromptTime] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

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

  const runAction = async (key: string, fn: () => Promise<void>): Promise<void> => {
    if (busyAction) return;
    setBusyAction(key);
    setStatus(null);
    try {
      await fn();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const savePdfToDevice = () =>
    runAction('save-pdf', async () => {
      const pdf = await buildPdfExport(new Date());
      if (Platform.OS === 'android') {
        const result = await saveToDeviceAndroid({
          filename: pdf.filename,
          mimeType: PDF_MIME,
          base64: pdf.base64,
        });
        deleteQuietly(pdf.tempUri);
        if (result.kind === 'canceled') return;
        setStatus(`Saved to your device as ${pdf.filename}.`);
        return;
      }
      const outcome = await shareFileiOS({
        filename: pdf.filename,
        base64: pdf.base64,
        mimeType: PDF_MIME,
        uti: 'com.adobe.pdf',
        dialogTitle: 'Helm — your log',
      });
      deleteQuietly(pdf.tempUri);
      if (outcome === 'unavailable') {
        setStatus('Sharing isn’t available on this device.');
      }
    });

  const sendPdf = () =>
    runAction('send-pdf', async () => {
      const pdf = await buildPdfExport(new Date());
      const outcome = await shareFileiOS({
        filename: pdf.filename,
        base64: pdf.base64,
        mimeType: PDF_MIME,
        uti: 'com.adobe.pdf',
        dialogTitle: 'Helm — your log',
      });
      deleteQuietly(pdf.tempUri);
      if (outcome === 'unavailable') {
        setStatus('Sharing isn’t available on this device.');
      }
    });

  const saveBackupToDevice = () =>
    runAction('save-backup', async () => {
      const backup = await buildJsonExport(new Date());
      if (Platform.OS === 'android') {
        const result = await saveToDeviceAndroid({
          filename: backup.filename,
          mimeType: JSON_MIME,
          base64: backup.base64,
        });
        if (result.kind === 'canceled') return;
        setStatus(`Backup saved to your device as ${backup.filename}.`);
        return;
      }
      const outcome = await shareFileiOS({
        filename: backup.filename,
        base64: backup.base64,
        mimeType: JSON_MIME,
        uti: 'public.json',
        dialogTitle: 'Helm — full backup',
      });
      if (outcome === 'unavailable') {
        setStatus('Sharing isn’t available on this device.');
      }
    });

  const sendBackup = () =>
    runAction('send-backup', async () => {
      const backup = await buildJsonExport(new Date());
      const outcome = await shareFileiOS({
        filename: backup.filename,
        base64: backup.base64,
        mimeType: JSON_MIME,
        uti: 'public.json',
        dialogTitle: 'Helm — full backup',
      });
      if (outcome === 'unavailable') {
        setStatus('Sharing isn’t available on this device.');
      }
    });

  const deleteEverything = () => {
    Alert.alert(
      'Delete everything',
      'This clears your profile, waypoints, degrees, and every log entry from this device.',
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

  const isAndroid = Platform.OS === 'android';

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
          onPress={savePdfToDevice}
          disabled={busyAction !== null}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>
            {busyAction === 'save-pdf' ? 'Saving' : 'Save a readable copy'}
          </Text>
          <Text style={styles.rowHint}>
            {isAndroid
              ? 'A printable PDF, dropped straight into a folder you pick.'
              : 'A printable PDF you can save to Files or send anywhere.'}
          </Text>
        </Pressable>

        {isAndroid ? (
          <Pressable
            onPress={sendPdf}
            disabled={busyAction !== null}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={styles.rowLabel}>
              {busyAction === 'send-pdf' ? 'Preparing' : 'Send a copy'}
            </Text>
            <Text style={styles.rowHint}>Email, messages, or a cloud app of your choice.</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={saveBackupToDevice}
          disabled={busyAction !== null}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>
            {busyAction === 'save-backup' ? 'Saving' : 'Back up your data'}
          </Text>
          <Text style={styles.rowHint}>
            {isAndroid
              ? 'A complete backup, dropped into the same folder you pick.'
              : 'A complete backup you can keep safe or restore later.'}
          </Text>
        </Pressable>

        {isAndroid ? (
          <Pressable
            onPress={sendBackup}
            disabled={busyAction !== null}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={styles.rowLabel}>
              {busyAction === 'send-backup' ? 'Preparing' : 'Send the backup'}
            </Text>
            <Text style={styles.rowHint}>
              Email it to yourself or upload to a cloud app for safekeeping.
            </Text>
          </Pressable>
        ) : null}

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
