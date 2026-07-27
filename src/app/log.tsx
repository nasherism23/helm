import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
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
import type { LogEntry } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Captain's Log — DESIGN §6. The one calmer surface in the app.
 *
 * `sand.100` warm ground — a quiet cove rather than the open bright
 * water of the rest of the app, but still in daylight, not below deck.
 * Entries flow down the page separated by hairline `sand.200` dividers,
 * dates in mono at `ink.500`, no cards, no bubbles, no avatars. The
 * `Write in the log` button opens a full-bleed composer as a modal:
 * auto-focused on open, keyboard-avoiding, dismisses on Cancel or Save.
 * The stream underneath refreshes on save.
 *
 * Weekly First Mate reflections (paid, later) sit in the same stream
 * marked only by a small `sun.500` rule at the left edge. That branch
 * lives here (`isFirstMate`) so when the paid path wires up the log
 * stays the entry point rather than growing a second screen.
 *
 * The route transition uses the slightly longer `motion.logSettle`
 * (~350ms) configured in `_layout.tsx` — a gentle settle into the
 * calmer surface, not a day→night flip.
 */

export default function Log() {
  const { loaded } = useHelmFonts();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);

  const load = useCallback(async () => {
    const db = await openDb();
    const list = await db.logEntries.list();
    setEntries(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!loaded) return <SafeAreaView style={styles.screen} />;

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

        <Pressable
          onPress={() => setComposerOpen(true)}
          style={({ pressed }) => [styles.openComposer, pressed && styles.pressed]}
        >
          <Text style={styles.openComposerLabel}>Write in the log</Text>
        </Pressable>

        <View style={styles.stream}>
          {entries.length === 0 ? (
            <Text style={styles.emptyBody}>
              Nothing logged yet. The first entry is usually the hardest one.
            </Text>
          ) : (
            entries.map((entry, i) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                isFirst={i === 0}
                // First Mate marker seam: when a weekly reflection lands
                // (Arc 3), the entry carries a variant flag and this
                // renders the magenta left rule. Until then, all entries
                // are user-written and this stays false.
                isFirstMate={false}
              />
            ))
          )}
        </View>
      </ScrollView>

      <Composer
        visible={composerOpen}
        onDismiss={() => setComposerOpen(false)}
        onSaved={async () => {
          setComposerOpen(false);
          await load();
        }}
      />
    </SafeAreaView>
  );
}

function Composer({
  visible,
  onDismiss,
  onSaved,
}: {
  visible: boolean;
  onDismiss: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setText('');
      // Slight delay so the modal fade finishes before focus — otherwise
      // Android occasionally races and drops the keyboard show.
      const id = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(id);
    }
    return;
  }, [visible]);

  const submit = async () => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    setSaving(true);
    try {
      const db = await openDb();
      await db.logEntries.append({ entry: trimmed });
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.composerScreen}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.composerScreen}
        >
          <View style={styles.composerHeader}>
            <Pressable
              onPress={onDismiss}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Text style={styles.headerActionLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={submit}
              disabled={saving || text.trim().length === 0}
              style={({ pressed }) => [
                styles.headerAction,
                pressed && styles.pressed,
                (saving || text.trim().length === 0) && styles.headerActionDisabled,
              ]}
            >
              <Text style={styles.headerActionPrimary}>{saving ? 'Working' : 'Save'}</Text>
            </Pressable>
          </View>
          <View style={styles.composerBody}>
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              placeholder="Write."
              placeholderTextColor={colors.ink[500]}
              multiline
              textAlignVertical="top"
              style={styles.composerInput}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function EntryRow({
  entry,
  isFirst,
  isFirstMate,
}: {
  entry: LogEntry;
  isFirst: boolean;
  isFirstMate: boolean;
}) {
  const dateLabel = formatEntryDate(entry.createdAt);
  return (
    <View style={[styles.entryRow, !isFirst && styles.entryDivider]}>
      {isFirstMate ? <View style={styles.firstMateRule} /> : null}
      <Text style={styles.entryDate}>{dateLabel}</Text>
      <Text style={styles.entryBody}>{entry.entry}</Text>
    </View>
  );
}

const formatEntryDate = (d: Date): string => {
  const y = d.getFullYear().toString().padStart(4, '0');
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const h = d.getHours().toString().padStart(2, '0');
  const min = d.getMinutes().toString().padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sand[100],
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
  },
  pressed: {
    opacity: 0.7,
  },
  backLabel: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  openComposer: {
    marginBottom: spacing.hero,
    paddingVertical: spacing.s5,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.pill,
    backgroundColor: colors.sun[500],
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  openComposerLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  emptyBody: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s5,
  },
  stream: {
    marginTop: spacing.s4,
  },
  entryRow: {
    paddingVertical: spacing.s6,
    position: 'relative',
  },
  entryDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.sand[200],
  },
  firstMateRule: {
    position: 'absolute',
    left: -spacing.gutter / 2,
    top: spacing.s5,
    bottom: spacing.s5,
    width: 2,
    backgroundColor: colors.sun[500],
  },
  entryDate: {
    color: colors.ink[500],
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    marginBottom: spacing.s2,
  },
  entryBody: {
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  composerScreen: {
    flex: 1,
    backgroundColor: colors.sand[100],
  },
  composerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.s5,
    paddingBottom: spacing.s5,
    borderBottomWidth: 1,
    borderBottomColor: colors.sand[200],
  },
  headerAction: {
    paddingVertical: spacing.s3,
    paddingHorizontal: spacing.s3,
  },
  headerActionDisabled: {
    opacity: 0.4,
  },
  headerActionLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  headerActionPrimary: {
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  composerBody: {
    flex: 1,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.section,
  },
  composerInput: {
    flex: 1,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: 19,
    lineHeight: 28,
  },
});
