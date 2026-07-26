import { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SeasonRing } from '@/components/SeasonRing';
import { currentSeasonOrdinal, type Season } from '@/lib/seasons';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * The share card, laid out at the exact output pixel size — DESIGN §6.
 *
 * 1080×1350. `sea.900` ground. The season ring rendered large so it
 * lands as an object, not an ornament; `SUMMER 43 / 75` in mono; the
 * North Star line in Bodoni beneath. `Helm` wordmark small at the
 * bottom in caption, `foam.dim`.
 *
 * Rendered at true size so react-native-view-shot captures a native
 * 1080×1350 raster. The share screen scales the visible preview
 * down with a `transform: [{scale}]` so the user sees a fitted card
 * without the export losing any pixels. Nothing here reads below
 * 24px (survives thumbnails), no hairline is thinner than 2px
 * (survives compression), palette is high contrast (survives
 * thumbnail).
 */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
export const SHARE_CARD_RING_SIZE = 780;

const SEASON_LABEL: Record<Season, string> = {
  spring: 'SPRING',
  summer: 'SUMMER',
  fall: 'FALL',
  winter: 'WINTER',
};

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
  const { season, ordinal } = currentSeasonOrdinal(birthdate, now);
  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      <View style={styles.ringWrap}>
        <SeasonRing
          birthdate={birthdate}
          lifeExpectancy={lifeExpectancy}
          now={now}
          size={SHARE_CARD_RING_SIZE}
        />
      </View>

      <View style={styles.textStack}>
        <Text style={styles.coordinates}>
          {SEASON_LABEL[season]} {ordinal} / {lifeExpectancy}
        </Text>
        {northStar ? <Text style={styles.northStar}>{northStar}</Text> : null}
      </View>

      <Text style={styles.wordmark}>HELM</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    backgroundColor: colors.instrument.background,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 96,
    paddingHorizontal: 60,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textStack: {
    alignItems: 'center',
    marginTop: spacing.section,
  },
  coordinates: {
    color: colors.instrument.textDim,
    fontFamily: typography.data.family,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 32 * 0.08,
    textTransform: 'uppercase',
  },
  northStar: {
    marginTop: spacing.section,
    color: colors.instrument.text,
    fontFamily: typography.display.family,
    fontSize: 52,
    lineHeight: 60,
    textAlign: 'center',
    maxWidth: SHARE_CARD_WIDTH - 240,
  },
  wordmark: {
    color: colors.instrument.textDim,
    fontFamily: typography.caption.family,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 28 * 0.12,
    textTransform: 'uppercase',
  },
});
