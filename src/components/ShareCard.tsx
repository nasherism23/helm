import { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { SeasonRing } from '@/components/SeasonRing';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * The share card, laid out at the exact output pixel size — DESIGN §6.
 *
 * 1080×1350. A bright sky.50→sea.100 sun-on-water gradient carries the
 * ground; the season ring lands as an object, large enough to read as
 * itself rather than an ornament, with the hero ordinal, the mono
 * `SUMMER 43 of 75` label, and the North Star line in Fraunces all
 * inside the ring per §4. A small `HELM` wordmark sits at the bottom.
 *
 * Rendered at true size so react-native-view-shot captures a native
 * 1080×1350 raster. The share screen scales the visible preview down
 * with a `transform: [{scale}]` so the user sees a fitted card without
 * the export losing any pixels. Nothing here reads below 24px (survives
 * thumbnails), no hairline is thinner than 2px (survives compression),
 * the palette is high contrast on the light ground per §6.
 */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
export const SHARE_CARD_RING_SIZE = 900;

type Props = {
  birthdate: Date;
  lifeExpectancy: number;
  now: Date;
  northStar: string | null;
};

export const ShareCard = forwardRef<View, Props>(function ShareCard(
  { birthdate, lifeExpectancy, now, northStar },
  ref,
) {
  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      {/* Sun-on-water ground gradient. Painted as an absolutely-positioned
          SVG rather than a native gradient view so it captures cleanly
          through view-shot on both platforms without a new dependency. */}
      <Svg style={StyleSheet.absoluteFill} width={SHARE_CARD_WIDTH} height={SHARE_CARD_HEIGHT}>
        <Defs>
          <LinearGradient id="share-ground" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.sky[50]} />
            <Stop offset="1" stopColor={colors.sea[100]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#share-ground)" />
      </Svg>

      <View style={styles.ringWrap}>
        <SeasonRing
          birthdate={birthdate}
          lifeExpectancy={lifeExpectancy}
          now={now}
          size={SHARE_CARD_RING_SIZE}
          {...(northStar ? { northStar } : {})}
        />
      </View>

      <Text style={styles.wordmark}>HELM</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 96,
    paddingHorizontal: 60,
  },
  ringWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.section,
  },
  wordmark: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: 32 * 0.16,
    textTransform: 'uppercase',
  },
});
