# ADR-0001: Local-first architecture for the free tier

- Status: accepted
- Date: 2026-07-24

## Context

The free tier is the marketing engine — it must be genuinely useful standalone. The two things it does (compute remaining seasons, render a share card) require only a birthdate and the device clock. A backend, an account, and a network round-trip would each add friction to an experience whose whole appeal is a moment of quiet arithmetic.

The paid tier is a separate story: authentication, AI-generated actions, weekly reflection. Coupling the free tier to that stack means every free user pays the cost of infrastructure they never touch, and every backend outage takes down the counter that half the product is.

## Decision

The free tier ships as a fully local app. State lives in `expo-sqlite` with a small `AsyncStorage` layer for simple keys. No account required, no network required, no server-side counter of any kind. Sync and identity arrive only when a user opts into the paid tier.

## Alternatives considered

- **Supabase from day one, anonymous auth for free users.** Would give us a unified data model, but every free install costs a database row and every counter tick costs a request. The reveal moment — the first time the app tells you how many summers you have left — must be instant and offline; a spinner here breaks the product.
- **Fully local, forever.** Considered and rejected only because Phase 3 (AI daily action, weekly reflection) genuinely needs a server to hold the API key and rate-limit generation. Local-forever is the right shape for the free tier and the wrong shape for the paid one.

## Consequences

- Free users are anonymous; there is no analytics event stream to lean on. Product judgment about the free tier comes from qualitative testing, not dashboards.
- The paid tier's onboarding must include a first-time sync that lifts local data into Supabase without asking the user to reason about it.
- Data export lives in Settings and reads from the local store; the same export must work whether or not the user has ever signed in.
- If the free tier ever needs a leaderboard, comparison, or shared feed, this decision is what we would revisit — and we should say no.
