import * as Sharing from 'expo-sharing';
import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ShareCard, SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH } from '@/components/ShareCard';
import { openDb } from '@/lib/db';
import type { NorthStar, Profile } from '@/lib/db/types';
import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Share card export — DESIGN §6 and the app's distribution engine.
 *
 * A 1080×1350 raster of the season ring on a bright sky.50→sea.100
 * sun-on-water ground. The card is laid out at true output pixel size
 * in `ShareCard`; a `transform: [{scale}]` shrinks it for the on-screen
 * preview so what the user sees matches what gets saved. Capture is one
 * native SVG-to-PNG shot with `react-native-view-shot`, then handed to
 * the OS share sheet via `expo-sharing`. iOS's sheet includes "Save
 * Image" so we do not need a separate camera-roll permission at this
 * arc.
 */

export default function Share() {
  const { loaded } = useHelmFonts();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [northStar, setNorthStar] = useState<NorthStar | null>(null);
  const [status, setStatus] = useState<'idle' | 'capturing' | 'sharing' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [captureRequested, setCaptureRequested] = useState(false);
  const cardRef = useRef<View>(null);
  const now = useRef(new Date()).current;
  const { width: screenWidth } = useWindowDimensions();

  const load = useCallback(async () => {
    const db = await openDb();
    setProfile(await db.profile.get());
    setNorthStar(await db.northStar.getActive());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const capture = async () => {
    if (!cardRef.current) return;
    setStatus('capturing');
    setErrorMessage(null);
    try {
      // Snap the entrance animation to its final frame before capture
      // so a fast tap can never freeze a mid-fade opacity into the PNG.
      // Two frames give the shared-value writes time to reach the UI
      // thread before view-shot reads the layer tree.
      setCaptureRequested(true);
      await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));

      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        width: SHARE_CARD_WIDTH,
        height: SHARE_CARD_HEIGHT,
      });
      setStatus('sharing');
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        setStatus('error');
        setErrorMessage('Sharing isn’t available on this device.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Helm',
        UTI: 'public.png',
      });
      setStatus('idle');
    } catch (e) {
      setStatus('error');
      setErrorMessage(e instanceof Error ? e.message : 'Couldn’t save the card.');
    }
  };

  if (!loaded || !profile) return <SafeAreaView style={styles.screen} />;

  // Fit the 1080-wide card into the visible column with a scale that
  // preserves ratio; the true pixel dimensions still capture unshrunk.
  const gutter = spacing.gutter * 2;
  const previewScale = (screenWidth - gutter) / SHARE_CARD_WIDTH;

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

        <Text style={styles.sectionLabel}>Share card preview</Text>

        <View
          style={[
            styles.previewFrame,
            {
              width: SHARE_CARD_WIDTH * previewScale,
              height: SHARE_CARD_HEIGHT * previewScale,
            },
          ]}
        >
          <View
            style={{
              width: SHARE_CARD_WIDTH,
              height: SHARE_CARD_HEIGHT,
              transform: [
                { translateX: -SHARE_CARD_WIDTH / 2 },
                { translateY: -SHARE_CARD_HEIGHT / 2 },
                { scale: previewScale },
                { translateX: SHARE_CARD_WIDTH / 2 },
                { translateY: SHARE_CARD_HEIGHT / 2 },
              ],
            }}
          >
            <ShareCard
              ref={cardRef}
              birthdate={profile.birthdate}
              lifeExpectancy={profile.lifeExpectancy}
              now={now}
              northStar={northStar?.text ?? null}
              assembleOnMount
              skipAssemble={captureRequested}
            />
          </View>
        </View>

        <Pressable
          onPress={capture}
          disabled={status === 'capturing' || status === 'sharing'}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionLabel}>{actionLabelFor(status)}</Text>
        </Pressable>
        {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const actionLabelFor = (status: 'idle' | 'capturing' | 'sharing' | 'error'): string => {
  switch (status) {
    case 'capturing':
      return 'Rendering';
    case 'sharing':
      return 'Sharing';
    case 'error':
      return 'Try again';
    case 'idle':
      return 'Save or share';
  }
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section * 2,
    alignItems: 'center',
  },
  header: {
    alignSelf: 'stretch',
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
    alignSelf: 'flex-start',
    marginBottom: spacing.s5,
  },
  previewFrame: {
    overflow: 'hidden',
    borderRadius: radii.card,
    // Soft warm daylight lift under the preview, no hard border.
    backgroundColor: colors.foam[0],
    shadowColor: colors.ink[900],
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 2,
  },
  action: {
    marginTop: spacing.hero,
    paddingVertical: spacing.s5,
    paddingHorizontal: spacing.s6,
    borderRadius: radii.pill,
    backgroundColor: colors.sun[500],
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  actionLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  error: {
    marginTop: spacing.s5,
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    textAlign: 'center',
  },
});
