import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { openDb } from '@/lib/db';
import type { LogEntry } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Captain's Log — DESIGN §6, the app's one Paper surface.
 *
 * Full paper: `chart.100` ground, `ink` body, hairline `chart.200`
 * dividers, dates in mono at `ink.dim`. No cards, no bubbles, no
 * avatars — just entries down the page.
 *
 * Weekly First Mate reflections (paid, later) sit in the same stream
 * marked only by a small magenta rule at the left edge. That branch
 * lives here (`isFirstMate`) so when Arc 3 wires up the paid path
 * the log stays the entry point rather than growing a second screen.
 *
 * The screen transition into and out of this route uses the 400ms
 * material cross-dissolve configured in `_layout.tsx` — this is the
 * one animation §5 lets us make noticeable, because the material
 * change carries meaning.
 */

export default function Log() {
  const { loaded } = useHelmFonts();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [composerText, setComposerText] = useState('');
  const [saving, setSaving] = useState(false);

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

  const submit = async () => {
    const trimmed = composerText.trim();
    if (trimmed.length === 0) return;
    setSaving(true);
    try {
      const db = await openDb();
      await db.logEntries.append({ entry: trimmed });
      setComposerText('');
      await load();
    } finally {
      setSaving(false);
    }
  };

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

        <View style={styles.composer}>
          <TextInput
            value={composerText}
            onChangeText={setComposerText}
            placeholder={
              entries.length === 0
                ? 'Nothing logged yet. The first entry is usually the hardest one.'
                : 'Write in the log.'
            }
            placeholderTextColor={colors.paper.textDim}
            multiline
            style={styles.composerInput}
          />
          <Pressable
            onPress={submit}
            disabled={saving}
            style={({ pressed }) => [styles.submit, pressed && styles.pressed]}
          >
            <Text style={styles.submitLabel}>{saving ? 'Working' : 'Write in the log'}</Text>
          </Pressable>
        </View>

        <View style={styles.stream}>
          {entries.map((entry, i) => (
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
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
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
    backgroundColor: colors.paper.background,
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section * 2,
  },
  header: {
    paddingTop: spacing.s2,
    paddingBottom: spacing.s5,
  },
  back: {
    paddingVertical: spacing.s2,
  },
  pressed: {
    opacity: 0.7,
  },
  backLabel: {
    color: colors.paper.textDim,
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  composer: {
    marginBottom: spacing.section,
  },
  composerInput: {
    color: colors.paper.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    paddingVertical: spacing.s3,
    minHeight: 80,
  },
  submit: {
    marginTop: spacing.s4,
    alignSelf: 'flex-start',
    paddingVertical: spacing.s3,
    paddingHorizontal: spacing.s5,
    borderRadius: radii.input,
    backgroundColor: colors.paper.text,
  },
  submitLabel: {
    color: colors.paper.background,
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  stream: {
    marginTop: spacing.s4,
  },
  entryRow: {
    paddingVertical: spacing.s5,
    position: 'relative',
  },
  entryDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.paper.rule,
  },
  firstMateRule: {
    position: 'absolute',
    left: -spacing.gutter / 2,
    top: spacing.s5,
    bottom: spacing.s5,
    width: 2,
    backgroundColor: colors.paper.today,
  },
  entryDate: {
    color: colors.paper.textDim,
    fontFamily: typography.data.family,
    fontSize: typography.data.fontSize,
    lineHeight: typography.data.lineHeight,
    letterSpacing: typography.data.letterSpacing,
    marginBottom: spacing.s2,
  },
  entryBody: {
    color: colors.paper.text,
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
});
