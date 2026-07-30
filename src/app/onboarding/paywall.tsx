import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useHelmFonts } from '@/theme/fonts';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/**
 * Onboarding step 7 — paywall placeholder.
 *
 * The First Mate upgrade appears once the user has felt something true
 * about their own life (the counter, the weekends, their North Star,
 * their waypoints). It's positioned as an invitation, not a wall: bright
 * ground, three tier cards, and a first-class "Maybe later" that lands
 * you on home.
 *
 * This is intentionally a visual placeholder — every tap resolves to
 * the same navigation. RevenueCat drops in at `startPurchase`, which
 * is where a real product SKU would go. Everything above (tier data
 * shape, selection state, CTA) is what a shipping version will use.
 */

type TierId = 'annual' | 'monthly' | 'lifetime';

type Tier = {
  id: TierId;
  label: string;
  price: string;
  cadence: string;
  note?: string;
  featured?: boolean;
};

// Prices per AGENTS §2. Annual is the default so it sits first and
// carries the featured treatment; the tier picker's initial selection
// tracks that. Wire the RevenueCat product identifiers into a lookup
// keyed on `TierId` when the paid flow comes online.
const TIERS: readonly Tier[] = [
  {
    id: 'annual',
    label: 'Annual',
    price: '$29',
    cadence: 'per year',
    note: 'Best value',
    featured: true,
  },
  { id: 'monthly', label: 'Monthly', price: '$4.99', cadence: 'per month' },
  { id: 'lifetime', label: 'Lifetime', price: '$39', cadence: 'one time' },
];

export default function OnboardingPaywall() {
  const router = useRouter();
  const { loaded } = useHelmFonts();
  const [selected, setSelected] = useState<TierId>('annual');

  // Land on the Voyage screen as the visual payoff after paywall —
  // first sight of the user's own voyage assembled from their inputs
  // (DESIGN §10.5). Uses `router.replace` so Back doesn't drop the
  // user back into the paywall.
  const complete = () => router.replace('/voyage?from=onboarding');

  // Placeholder: real integration replaces the body with a RevenueCat
  // purchase call and only navigates on success. Errors surface inline
  // rather than blocking the user from `Maybe later` — the wall must
  // never trap someone who wants out.
  const startPurchase = (_tier: TierId) => complete();

  if (!loaded) return <SafeAreaView style={styles.screen} />;

  // Every TierId has a matching entry, so the fallback is defensive
  // rather than reachable — but it keeps TS happy under strict indexed
  // access and matches the initial 'annual' default.
  const selectedTierLabel = TIERS.find((t) => t.id === selected)?.label ?? 'Annual';

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          <Text style={styles.prompt}>Meet your First Mate</Text>
          <Text style={styles.pitch}>
            The free Helm suggests one small action every day. The First Mate personalizes them —
            and every Sunday, reads your log and reflects back one pattern.
          </Text>

          <View style={styles.tiers}>
            {TIERS.map((tier) => (
              <TierCard
                key={tier.id}
                tier={tier}
                selected={selected === tier.id}
                onPress={() => setSelected(tier.id)}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={() => startPurchase(selected)}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        >
          <Text style={styles.primaryLabel}>Start with {selectedTierLabel}</Text>
        </Pressable>
        <Pressable
          onPress={complete}
          style={({ pressed }) => [styles.maybeLater, pressed && styles.pressed]}
        >
          <Text style={styles.maybeLaterLabel}>Maybe later</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function TierCard({
  tier,
  selected,
  onPress,
}: {
  tier: Tier;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tierCard,
        tier.featured && styles.tierCardFeatured,
        selected && styles.tierCardSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.tierTopRow}>
        <Text style={styles.tierLabel}>{tier.label}</Text>
        <Text style={styles.tierPrice}>{tier.price}</Text>
      </View>
      <View style={styles.tierBottomRow}>
        {tier.note ? <Text style={styles.tierNote}>{tier.note}</Text> : <View />}
        <Text style={styles.tierCadence}>{tier.cadence}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sky[50],
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.section,
  },
  body: {
    marginTop: spacing.hero,
  },
  prompt: {
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
  },
  pitch: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    marginTop: spacing.s4,
    marginBottom: spacing.section,
  },
  tiers: {
    marginTop: spacing.s4,
    gap: spacing.s4,
  },
  tierCard: {
    padding: spacing.s6,
    backgroundColor: colors.foam[0],
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.sea[200],
    // Soft warm daylight lift, not a dark drop shadow (DESIGN §7).
    shadowColor: colors.ink[900],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 1,
  },
  tierCardFeatured: {
    borderColor: colors.sun[500],
    borderWidth: 2,
    // Compensate for the +1px border so cards keep a consistent height.
    padding: spacing.s6 - 1,
  },
  tierCardSelected: {
    // Tapping any card marks it selected; if a non-featured tier gets
    // the selection, it borrows the featured gold border so the CTA
    // below never disagrees with the visual.
    borderColor: colors.sun[500],
    borderWidth: 2,
    padding: spacing.s6 - 1,
  },
  tierTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  tierLabel: {
    color: colors.ink[900],
    fontFamily: typography.title.family,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  tierPrice: {
    color: colors.ink[900],
    fontFamily: typography.data.family,
    fontSize: 22,
    letterSpacing: typography.data.letterSpacing,
  },
  tierBottomRow: {
    marginTop: spacing.s3,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  tierNote: {
    color: colors.sun[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  tierCadence: {
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
  },
  footer: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.hero,
    paddingTop: spacing.s4,
  },
  primary: {
    backgroundColor: colors.sun[500],
    borderRadius: radii.pill,
    paddingVertical: spacing.s5,
    alignItems: 'center',
  },
  primaryLabel: {
    // Small text on gold reads with ink, not white — DESIGN §7 contrast rule.
    color: colors.ink[900],
    fontFamily: typography.bodyStrong.family,
    fontSize: typography.bodyStrong.fontSize,
    lineHeight: typography.bodyStrong.lineHeight,
  },
  maybeLater: {
    marginTop: spacing.s4,
    paddingVertical: spacing.s3,
    alignItems: 'center',
  },
  maybeLaterLabel: {
    color: colors.ink[500],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  pressed: {
    opacity: 0.75,
  },
});
