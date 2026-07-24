# Helm

[![CI](https://github.com/nasherism23/helm/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nasherism23/helm/actions/workflows/ci.yml)

> Helm computes your remaining seasons from your own life — then turns the life you want into one small course correction per day.

<!-- demo -->

_Demo recording — placeholder. A 30–60 second capture of the counter reveal and share card export goes here once Phase 1 ships._

---

## The problem

Most habit apps sell the same trick: a streak, a badge, a chain. They work by threatening the loss of a number, and they treat the person on the other end as somebody who needs to be talked into their own life.

The apps that don't do that — the Stoicism widgets, the "you have X weeks left" pages — get the framing right and stop there. They tell you a hard truth once and leave you to it. A poster.

There is a real product between the two. Something that (1) says the true thing about how much time is left, in a way that lands, and (2) does one small useful thing about it, every day, without pretending your life is a fitness game.

## What Helm is

Two layers, shipped in phases:

1. **The Counter** — a stark, personal visualisation of your remaining time: summers left, seasons left, weekends before your kid turns eighteen. Local, offline, free. The share card is the marketing.
2. **The First Mate** — after you write your North Star, a small model turns it into one atomic action per day (≤5 minutes, physically startable, no "reflect on"). Weekly, a larger model reads your captain's log and reflects one pattern back in prose. Paid, ~$29/year, no streaks, no shame.

The design has two materials — Instrument (deep sea, engraved brass, glass) for navigation surfaces and Paper (chart stock, ink, chart-magenta) for the log — and moves between them deliberately. That distinction is enforced in the type system so a component can't accidentally render an instrument on paper. Full visual spec: [`DESIGN.md`](DESIGN.md).

## Architecture

```
Free tier (Phase 1):    device only
┌──────────────────────────────────────┐
│  Expo app (iOS / Android)            │
│    ├── expo-router                   │
│    ├── expo-sqlite                   │
│    └── react-native-view-shot        │
└──────────────────────────────────────┘

Paid tier (Phase 3):    device ─── Supabase
┌────────────────────┐        ┌──────────────────────────┐
│  Expo app          │──JWT──►│  Postgres + RLS          │
│  RevenueCat SDK    │        │  Edge Functions:         │
└────────────────────┘        │    generate-headings     │
        ▲                     │    generate-degree       │
        │ webhook             │    weekly-reflection     │
        │                     └──────────────┬───────────┘
┌───────┴────────┐                           │
│  RevenueCat    │                           ▼
└────────────────┘                    Anthropic API
                                        (Haiku / Sonnet)
```

Key properties:

- **The counter runs with the airplane in flight mode.** No account, no round-trip, no server-side clock. See [ADR-0001](docs/decisions/0001-local-first-free-tier.md).
- **API keys never live on the client.** All AI calls go through Supabase Edge Functions using the user's JWT. Service-role writes are reserved for the RevenueCat webhook.
- **Paid state is single-sourced from RevenueCat entitlements.** The app never infers paid status from a local flag.

## Tech decisions and their tradeoffs

| Choice                                                                        | Why                                                                                                                                           | Cost                                                                                                                                      |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Expo (SDK 57) + expo-router                                                   | Cloud builds via EAS mean this project never depends on a local Xcode or Android Studio install. File-based routing keeps navigation legible. | Locked into Expo's release cadence; anything requiring a custom native module needs a config plugin or a rewrite.                         |
| TypeScript strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` | The math module and the material discriminant both benefit from a compiler that refuses to guess.                                             | A steeper wall for one-off scripts; worth it here.                                                                                        |
| Local-first free tier                                                         | See [ADR-0001](docs/decisions/0001-local-first-free-tier.md).                                                                                 | No analytics for free users; product judgment is qualitative.                                                                             |
| Haiku for daily, Sonnet for weekly                                            | See [ADR-0002](docs/decisions/0002-model-routing.md).                                                                                         | Two prompts, two failure modes, two cost lines to watch.                                                                                  |
| No streaks, ever                                                              | See [ADR-0003](docs/decisions/0003-no-streaks.md).                                                                                            | Marketing loses a metric that peer apps get to lean on.                                                                                   |
| Design tokens as the only source of colour                                    | ESLint rejects raw hex outside `src/theme/tokens.ts`; Instrument and Paper are separate branches of the palette, keyed by a `Material` union. | Slightly more ceremony when defining a new surface. Pays for itself the first time somebody almost renders ink on navy.                   |
| Meteorological, Northern Hemisphere seasons                                   | Simple, deterministic, no ephemeris. Matches the "Summer 43" phrasing in the spec.                                                            | Southern Hemisphere users see the opposite season name to what's outside their window. Documented, revisited before international launch. |

## Repository layout

```
src/app/           expo-router routes (minimal placeholder this session)
src/theme/         design tokens + font loader
src/lib/           pure logic — seasons math lives here
src/lib/__tests__  jest specs, 100% branch coverage on seasons
docs/decisions/    ADRs
.github/workflows  CI
```

## Local setup

Prerequisites: Node 20 LTS (see `.nvmrc`), an Expo account for cloud builds.

```bash
nvm use
npm install --legacy-peer-deps    # SDK 57 has an upstream peer conflict; see the CI file
npm run typecheck
npm run lint
npm test
npm start                          # opens the Expo dev tools
```

Cloud builds:

```bash
npx eas init                       # one-time; links to your Expo project
npx eas build --profile development --platform ios
npx eas build --profile preview
npx eas build --profile production
```

## Status

Session one — foundation only. In place: Expo + TS strict + expo-router, design tokens, seasons math with 25 tests at 100% branch coverage, CI (green), ADR scaffolding. Next: the season ring, the counter reveal, the share card.
