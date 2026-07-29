import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { SeasonRing } from '@/components/SeasonRing';
import { AnimatedNeedle } from '@/motion/AnimatedNeedle';
import { useHelmFonts } from '@/theme/fonts';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * Dev-only fixture screen for the Season Ring. Not reachable in a
 * production build: the route file ships, but the module short-circuits
 * to a redirect before rendering. Serves as an at-a-glance regression
 * board while the ring is being tuned — real usage lives on The Helm.
 */

const NOW = new Date(Date.UTC(2026, 6, 25));

type Fixture = {
  label: string;
  birthdate: Date;
  lifeExpectancy: number;
  northStar?: string;
  bearing?: number;
  pastExpectancyLabel?: string;
  size?: number;
};

const SHARE_CARD_SIZE = 1080;

const FIXTURES: readonly Fixture[] = [
  {
    label: 'Newborn — ordinal 1',
    birthdate: new Date(Date.UTC(2026, 6, 1)),
    lifeExpectancy: 75,
  },
  {
    label: '35-year-old — spring birthday',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 75,
  },
  {
    label: '70-year-old — winter birthday',
    birthdate: new Date(Date.UTC(1956, 1, 20)),
    lifeExpectancy: 75,
  },
  {
    label: 'Past expectancy — stark reading',
    birthdate: new Date(Date.UTC(1934, 8, 3)),
    lifeExpectancy: 75,
  },
  {
    label: 'Past expectancy — bonus round hook',
    birthdate: new Date(Date.UTC(1934, 8, 3)),
    lifeExpectancy: 75,
    pastExpectancyLabel: 'bonus round',
  },
  {
    label: 'Long span — 100 ticks',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 100,
  },
  {
    label: 'North Star — short (1 line, full size)',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 75,
    northStar: 'Live near water',
    bearing: 72,
  },
  {
    label: 'North Star — medium (2 lines, full size)',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 75,
    northStar: 'Be a father my kids trust',
    bearing: 72,
  },
  {
    // Bearing 0 puts the tail dead south — straight down through the
    // North Star line, which is where the descender collision surfaced.
    label: 'North Star — long (auto-shrinks, tail straight-down)',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 75,
    northStar: 'Learn to sail and spend the golden years of my life on open water',
    bearing: 0,
  },
  {
    label: 'Share-card scale — 1080px (scroll horizontally)',
    birthdate: new Date(Date.UTC(1991, 3, 12)),
    lifeExpectancy: 75,
    northStar: 'Be a father my kids trust',
    bearing: 72,
    size: SHARE_CARD_SIZE,
  },
];

export default function RingLab() {
  const { loaded } = useHelmFonts();

  if (!__DEV__) return <Redirect href="/" />;
  if (!loaded) return <View style={styles.screen} />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {FIXTURES.map((fixture) => {
        const ringSize = fixture.size ?? 320;
        const ring = (
          <View style={{ width: ringSize, height: ringSize }}>
            <SeasonRing
              birthdate={fixture.birthdate}
              lifeExpectancy={fixture.lifeExpectancy}
              now={NOW}
              {...(fixture.northStar !== undefined ? { northStar: fixture.northStar } : {})}
              {...(fixture.pastExpectancyLabel !== undefined
                ? { pastExpectancyLabel: fixture.pastExpectancyLabel }
                : {})}
              {...(fixture.size !== undefined ? { size: fixture.size } : {})}
            />
            {fixture.bearing !== undefined ? (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <AnimatedNeedle size={ringSize} bearing={fixture.bearing} />
              </View>
            ) : null}
          </View>
        );
        return (
          <View key={fixture.label} style={styles.row}>
            <Text style={styles.label}>{fixture.label}</Text>
            {fixture.size !== undefined && fixture.size > 320 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator>
                {ring}
              </ScrollView>
            ) : (
              ring
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.gutter,
    gap: spacing.section,
  },
  row: {
    alignItems: 'center',
    gap: spacing.s4,
  },
  label: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
});
