# ADR-0002: Route Haiku for daily, Sonnet for weekly

- Status: accepted
- Date: 2026-07-24

## Context

The paid tier makes two very different AI calls. The daily One Degree is short (≤5 minutes of user action, ~150 output tokens), personal but formulaic, and runs once per user per day. The weekly reflection reads a week of logs and answers with prose in a specific voice; it runs once per user per week and its output has to feel written, not generated.

Cost target for the paid tier is ≤ $0.15 per user per month. A single model tier for both jobs either overpays for the daily action or underdelivers on the reflection.

## Decision

- **Daily One Degree** — Claude Haiku. Small model, small input (headings, last seven degrees, last three log entries, day of week), strict JSON output.
- **Weekly reflection** — Claude Sonnet. Larger context (a week of logs and degree history), prose output ≤120 words in the ship's-log voice.
- Onboarding heading generation uses Sonnet too. It happens once per lifetime and its quality sets the user's first impression of the paid tier.

## Alternatives considered

- **Sonnet for everything.** Simpler routing, but ~5–8× the daily cost with no user-visible quality gain — the daily action is a short imperative sentence, and Haiku produces it fine.
- **Haiku for everything.** Cheapest, but the weekly reflection is the one moment the paid tier has to sound literary rather than instructional. Haiku's output for that job is competent and forgettable, which is worse than nothing for a $29/year product.
- **A larger frontier model for the reflection.** Considered as a quality ceiling. Rejected on cost and because Sonnet's voice is already close enough that the marginal spend would not be user-perceptible at the length we return.

## Consequences

- The `usage` table records `model` per call; per-user monthly cost dashboards need to group by model.
- The daily prompt lives with `generate-degree` in its own Edge Function and can be A/B tested independently of the reflection prompt.
- If Anthropic ships a materially cheaper or better Sonnet-tier model, only two Edge Functions have to change; the router itself is one field in a config.
- If a user hits the paid rate limit (2 daily degree generations per day), the fallback is a message, not a downgrade to a different model — model choice is a quality lever, not a rate-limit escape hatch.
