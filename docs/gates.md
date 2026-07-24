# Launch gates

Things that must be true before the labelled milestone begins. These live outside the codebase on purpose — CI cannot check for them.

## Before starting Phase 3 (The First Mate — paid, AI-powered)

Per AGENTS §7:

- [ ] Phase 1's share card has been posted publicly at least once.
- [ ] The counter reveal has been tested on at least five real people, in person, and the reaction observed. Not screenshotted, not sent over chat — sat next to.

The rule exists because the reveal is the entire free product. If it doesn't land in a room with a stranger, the paid tier is being built on nothing.

## Before international launch

- [ ] Southern Hemisphere season labelling decided. The current implementation is meteorological Northern Hemisphere (`src/lib/seasons.ts`); a user in Sydney sees "Summer" during their July winter. Options: swap labels by hemisphere from device locale, offer a manual toggle in Settings, or ship a variant that names solstices/equinoxes instead. Any of these is fine — none of them is the default.
- [ ] Astronomical vs meteorological season boundaries decided (three-week difference; astronomical needs an ephemeris or a lookup table).
- [ ] Copy audited for any string that assumes June = warm or December = cold.

## Before shipping any AI feature to a paid user

- [ ] `usage` table exists and every Edge Function writes to it on every call, including failures.
- [ ] Per-user monthly cost alert wired at $0.50 (per AGENTS §4).
- [ ] RLS policies tested by attempting a cross-user read with a second test account, not merely written and code-reviewed (per AGENTS §3).
- [ ] RevenueCat webhook signature verification wired and manually tested with a replayed webhook.
