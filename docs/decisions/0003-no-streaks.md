# ADR-0003: No streaks, no shame, no gamification

- Status: accepted
- Date: 2026-07-24

## Context

The dominant pattern for daily-habit apps is the streak: a number that grows while you comply and resets to zero when you don't. Streaks are effective at short-term retention and hostile to the thing this app is about. A memento-mori product cannot spend its emotional register on the fear of breaking a chain.

Missed days are the norm for anything meaningful over a lifetime. The design has to greet drift the same way weather is greeted — as something to steer through, not something to be shamed by.

## Decision

The product has:

- no streak counter
- no badges, points, or levels
- no leaderboard, social feed, or public comparison
- no "you're on fire" copy, no exclamation marks, no red
- no failure states in the data model — a missed degree is simply `completed_at IS NULL`

A missed day is called *drift*. After three quiet days the app offers a smaller degree, not a scolding.

## Alternatives considered

- **A streak with a "grace day" every week.** Softer than a hard streak but still frames the day as a compliance event. Rejected — the framing is the harm, not the harshness.
- **A private streak (visible only in Settings).** Would still leak into the user's sense of the app; if a number is worth showing, it is worth acting on, and acting on it drags the product back toward gamification.
- **A weekly summary of days completed.** Considered as a neutral reporting metric. Rejected because the weekly reflection (see ADR-0002) already reads the log and speaks to it — a bare percentage would compete with prose that is doing the same job better.

## Consequences

- The data model records completion (`completed_at`) and nothing else. There is no `streak_length`, `longest_streak`, `missed_count`, or `last_seen` field to be tempted by.
- Notifications are muted by design. The daily prompt is a single, chosen-time nudge; the drift response is one gentle line after three days, not an escalating chain.
- Marketing copy for the product cannot lean on the retention numbers that streak-based apps report — an intentional cost, taken.
- If this decision is ever reversed under growth pressure, the entire product has drifted. Reversing it is the signal, not the outcome.
