# AGENTS.md — Helm

> AI-assisted intentional-living app. Bright, hopeful, nautical. Working title: **Helm**.
> One-line pitch: *Helm shows you the seasons ahead as a horizon to sail toward — then turns the life you want into one small heading-correction a day.*
>
> **Mood note (governs everything visual):** bright Caribbean daylight — sea-glass, white, warm sand, gold sun. The counter is a *horizon you're sailing toward*, not a clock counting down. Hopeful and energizing, never solemn, dark, or heavy. `DESIGN.md` §0 is the source of truth on feeling; read it first.

---

## 1. Product Overview

Helm has two layers:

1. **The Counter (free, on-device, zero API cost)** — A bright, beautiful visualization of the seasons ahead: summers, seasons, estimated weekends before kids turn 18 — shown as a horizon to sail toward. This is the viral hook and the share-card engine.
2. **The First Mate (paid, AI-powered)** — User names their North Star (the life they want) once, and shares a sense of *where they are now* on the way to it. AI shapes the North Star into 3–4 **Waypoints** (life domains) and generates one atomic daily action (**One Degree**) that takes ≤5 minutes — sized to the real gap between where the user is and where they're going, and adapting to their log over time. Weekly, AI reads the captain's log and reflects patterns back.

### Non-negotiable product principles
- **No streaks. No shame. No gamification.** Missed days are "drift," and the app responds with one gentle course correction, never a broken chain.
- **Free tier must be genuinely useful standalone** — it is the marketing engine.
- **The daily degree is never an empty box.** Free users get a suggested action from a curated in-app library, matched to their waypoints — they accept it or swap it, they never face a blank field. The paid wall is *personalization and effort removed*: the AI generates a degree tuned to the user's own context and log, rather than picking from a fixed set. Free feels complete; paid feels bespoke.
- Tone throughout: bright, hopeful, warm, encouraging — sunlight and forward motion, never solemn or heavy. Think morning on the water, not a productivity dashboard and not a mortality clock.

---

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| App | Expo (latest SDK) + React Native + TypeScript | Match BidMonster conventions where sensible |
| Builds | EAS | Dev machine is a 2018 Intel MacBook — **never require local native builds**; all builds go through EAS |
| Local data | expo-sqlite (or AsyncStorage for simple keys) | Free tier is **local-first**; app fully works offline |
| Backend | Supabase (Postgres + Auth + Edge Functions) | Only required for paid tier + sync |
| AI | Anthropic API, called **only from Supabase Edge Functions** | Never ship an API key in the client. Ever. |
| Models | Haiku for daily One Degree generation; Sonnet for weekly log reflection and onboarding waypoint generation | Cost target: ≤ $0.15/paid user/month |
| Payments | RevenueCat | Products: annual $29 (default), monthly $4.99, lifetime $39 |
| Notifications | expo-notifications | Daily degree prompt (user-chosen time), drift nudge after 3 quiet days |
| Share cards | react-native-view-shot | Rendered on-device, no server |

---

## 3. Data Model

Local SQLite mirrors these tables; Supabase holds them for authed (paid/synced) users.

```sql
-- users handled by Supabase Auth

profiles (
  id uuid pk references auth.users,
  birthdate date not null,
  life_expectancy int default 75,        -- user-adjustable
  kids jsonb,                            -- [{ name_or_label, birthdate }] optional, labels ok, no real names required
  daily_prompt_time time default '06:00',
  created_at timestamptz
)

north_stars (
  id uuid pk, user_id uuid fk,
  text text not null,                    -- the life they want, plain language
  created_at timestamptz, revised_at timestamptz
)

waypoints (
  id uuid pk, user_id uuid fk, north_star_id uuid fk,
  label text not null,                   -- e.g. "Live near water"
  detail text,
  sort int, active bool default true
)

degrees (                                -- daily atomic actions
  id uuid pk, user_id uuid fk, waypoint_id uuid fk,
  action text not null,                  -- "Text the realtor one question"
  source text check (source in ('ai','curated','manual')),  -- curated = from the free library
  assigned_date date not null,
  completed_at timestamptz,              -- null = not done; no failure states
  unique (user_id, assigned_date)
)

-- curated action library (ships with the app, free tier; not user data)
-- Stored in-app (bundled JSON/seed), not per-user. Tagged so the app can
-- match a good default action to the user's waypoints without any AI call.
curated_actions (
  id text pk,
  action text not null,                  -- ≤5-min, concrete, physical, in-voice
  tags text[]                            -- waypoint domains it fits (e.g. 'water','family','work','health')
)

log_entries (                            -- captain's log
  id uuid pk, user_id uuid fk,
  entry text not null,
  degree_id uuid fk,                     -- optional link to that day's action
  created_at timestamptz
)

reflections (                            -- weekly AI "reading of the log"
  id uuid pk, user_id uuid fk,
  week_start date, body text, model text, created_at timestamptz
)
```

### RLS (apply to every table, no exceptions)
- Every table: `user_id = auth.uid()` for select/insert/update/delete.
- Edge Functions use the caller's JWT, not the service role, for user-scoped reads/writes.
- Service role only for webhook handlers (RevenueCat) — verify webhook signatures.
- Read the real artifact: after writing policies, test them by attempting cross-user reads with a second test account before calling RLS done.

---

## 4. AI Integration (Edge Functions only)

### `generate-waypoints` (Sonnet, one-time at onboarding)
Input: north star text. Output: strict JSON `{ waypoints: [{ label, detail }] }`, 3–4 items.
Prompt rules: waypoints are identity-level domains, not tasks. No productivity jargon.

### `generate-degree` (Haiku, daily, ~800 in / ~150 out tokens)
Input: waypoints, **the user's current position per waypoint (see below)**, last 7 degrees + completion status, last 3 log entries (truncated), day of week.
Output: strict JSON `{ waypoint_id, action, why }`.
Constraints in prompt: action must be doable in ≤5 minutes, concrete, physically startable today, never "reflect on" or "think about." **Size the step to the gap between the user's current position and the waypoint — the right next step for someone just starting is different from someone already underway, even with the same North Star.** Rotate waypoints; if user drifted, make the action smaller, not bigger.

### Current position — the "where I'm at" model (this is what makes the AI worth paying for)
The single most important input to a good atomic step is not the goal — it's the distance between the goal and where the user actually is right now. The curated free tier can only tag-match a waypoint; the paid AI reasons about that gap. This is the core paid-tier value.

- **Starting snapshot (at setup):** for each waypoint, the user can add a short, freeform "where I'm at" note — as much or as little as they want (a sentence, a paragraph, or nothing). No required fields, no forms. "Haven't started, just a dream" is as valid as three sentences of detail. Stored per waypoint.
- **Continuous refinement (over time):** the AI's sense of current position is updated by ongoing signals — completed vs. skipped degrees, and captain's-log entries. Where you are is not frozen at setup; it sharpens as the app is used. A weekly step of position-inference can fold recent log/progress into an updated position note per waypoint.
- **Voice/framing:** current position is never framed as "how far behind you are." It's coordinates, not judgment — where you're standing so the next heading-correction can be true. Warm, hopeful, per DESIGN §8.
- **Data:** store as a `position` field per waypoint (or a small `positions` table keyed by waypoint, with `note`, `source` ai/user, `updated_at`), included in the `generate-degree` input.
- **Free-tier seam:** free users don't get position-aware steps (curated tag-match only), but the onboarding "where I'm at" capture can still exist as a lightweight input that becomes powerful the moment they upgrade — a clean upgrade seam.

### The free taste of paid (the conversion moment)
Free users get exactly **one** real taste of the first mate, at the highest-emotion point, then the app quietly reverts to the curated free experience. No countdown, no nagging, no hard wall.

- **When:** during onboarding, right after the user writes their North Star and their "where I'm at" note — the emotional peak. The first mate generates their **first One Degree live**: a real, position-aware, personalized step (a genuine `generate-degree` call, not a curated tag-match). They watch their dream become a concrete next action.
- **The naming moment:** immediately after, a warm line names what just happened — e.g. "That was your first mate. It can chart one of these for you every day, tuned to exactly where you are." This is the only place the value is *told*, because the user just *felt* it.
- **After the taste:** the app proceeds into the normal free experience — the daily One Degree is curated-by-default (tag-matched from the library). The paid option lives quietly in the degree slot as "Let the first mate chart this one," which leads to the paywall. No reversion is framed as a loss or a lock; free is still genuinely complete.
- **Cost:** one `generate-degree` call per new free user (plus the existing one-time `generate-waypoints`). Negligible. Gate server-side so it's truly once per user.
- **Why one and not several:** a single taste at peak emotion is a memory the user carries; a metered "3 left" counter turns a gift into a countdown and cheapens it. Restraint converts better and fits the no-shame brand.

### `weekly-reflection` (Sonnet, weekly, ~2K in / ~400 out)
Input: the week's log entries + degree history. Output: short prose reflection (≤120 words) in ship's-log voice. Surfaces one pattern, asks zero questions, prescribes nothing.

### Cost guardrails
- Rate limit: 2 degree generations/day, 1 reflection/week per user (server-enforced).
- Free users: 1 lifetime `generate-waypoints` call + 1 lifetime `generate-degree` call (the onboarding taste), then curated-only. Gate both server-side.
- Log all token usage to a `usage` table; alert if any user exceeds $0.50/month.

### Curated actions (free tier, no API — the "never an empty box" engine)
- A bundled library (~40+ to start) of concrete, ≤5-minute, physically-startable actions written in the app's voice, each tagged by waypoint domain.
- On the home screen, the free app surfaces one suggested degree matched to the user's active waypoints (simple tag match + rotation so it doesn't repeat). User taps **Use this**, **Pick another** (cycles the library), or **Write your own**.
- This is what makes the free experience feel complete. The paid `generate-degree` upgrade swaps this curated pick for an AI action tuned to the user's real context and log — same slot, better fill. Keep the seam clean so the AI simply overrides the source.

---

## 5. Screens (MVP)

1. **The Helm (home)** — The season ring (bright daylight compass) is the hero, big ordinal at its center. Today's One Degree sits below as a *suggested* action (curated free / AI paid), never a blank field: Use this / Pick another / Write your own. Mark done → needle glides. See DESIGN.md §6.
2. **Onboarding** — Birthdate (natural M/D/Y picker) → the counter reveal (bright, hopeful, lands as *possibility*) → optional kids' ages → "weekends ahead" reveal → name North Star → suggested waypoints the user confirms/edits (tap, don't type) → paywall *after* the magic.
3. **The Chart** — North Star + waypoints; degree history as a bright course line toward the next step.
4. **Captain's Log** — The calmer warm (`sand`) surface. Plain entries, newest first. Weekly reflection appears as a distinct "First Mate" entry (paid).
5. **Share Card** — Season ring + ordinal + North Star line over bright sun-on-water ground. One tap to save/share. Free tier, subtle "Helm" wordmark. The distribution engine — must look like *a dream posted*, not a stat.
6. **Settings** — Prompt time, life expectancy, kids, subscription management, export data (JSON), delete everything.

---

## 6. Design System

**Full spec lives in `DESIGN.md` — it is authoritative on anything visual. Read §0 (feeling) and §11 (taste layer) before any UI work. Summary:**

- **Mood:** bright Caribbean daylight — sea-glass, white, warm sand, gold sun. One bright airy world lit by the sun. Depth comes from *light and space*, never darkness. No dark/night mode. Nothing solemn.
- **Palette:** `sky.50` `#F4FBFC` ground, `foam.0` white cards, sea-glass `sea.100–600` (turquoise, the world), `sun.500` `#F4A924` (gold — the one hero accent: current season, needle, today), `sand.100` `#FBF6EC` (calmer Log surface), `drift.300` for off-track. Text is `ink.900` `#0E2A2E`, never pure black. **No red, ever.**
- **Type:** Fraunces (warm display + numerals — hopeful, not engraved), Plus Jakarta Sans (body/UI), IBM Plex Mono (coordinates/data). All via expo-google-fonts.
- **Signature element:** the Season Ring — the compass bezel *is* the counter, one tick per season, current season in gold, rendered as a bright daylight instrument. Build this first, make it beautiful.
- **Taste layer (§11), non-negotiable:** one dramatically-sized hero per screen; accent on only a few elements; generous air; dramatic type hierarchy; tap-don't-type; depth through light; the compass is a real instrument, not an icon; steal a reference's bones (structure) never its skin (palette/mood).
- **Motion:** light, buoyant, gliding — a boat under sail, not a needle in oil. Reduced motion loses drama and nothing else.
- The counter reveal and the share card are the two highest-craft surfaces. Spend disproportionate effort there.
- **Standard to hold:** world-class or it's not done. The test — does the screen feel like a bright hopeful morning on the water, one clear thing to look at, room to breathe? If it feels heavy, busy, flat, cramped, or solemn, it's not done regardless of whether the code is correct.

---

## 7. Build Phases

**Phase 1 — The Counter (ship this first, fully free)**
Onboarding, seasons math, kids math, home screen with static compass, share card, daily notification with a rotating reflection line. No backend, no auth, no AI. This alone is App Store-submittable.

**Phase 2 — Manual steering**
Waypoints (manually written), manual daily degree, captain's log, compass animation. Still fully local.

**Phase 3 — The First Mate (paid)**
Supabase auth + sync, Edge Functions, RevenueCat, the three AI functions, weekly reflection, paywall.

Do not start Phase 3 until Phase 1's share card has been posted publicly and the reveal moment tested on at least 5 real people.

---

## 8. The Math (Phase 1 core logic, keep in one pure module)

`lib/seasons.ts` — pure functions, unit-tested:
- `seasonsRemaining(birthdate, lifeExpectancy, now)` → per-season counts (summers, winters, springs, falls, Christmases)
- `currentSeasonOrdinal(birthdate, now)` → "Summer 43"
- `weekendsWithKid(kidBirthdate, now, until = 18th birthday)` → integer
- `carriesRemaining` style stats are OUT of scope for MVP (v2 candidate)
- All date math via `date-fns`; test edge cases: leap years, birthdays today, kids already >18 (return 0, phrase gently in UI: "every one of these is a bonus round").

---

## 9. Conventions & Guardrails for Agents

- TypeScript strict mode. No `any` without a comment justifying it.
- Plan-first mode for anything touching payments, auth, or RLS; build-and-see is fine for UI.
- Money/subscription state comes from RevenueCat entitlements only — never infer paid status from local flags.
- All user data exportable and deletable (Settings). This is deeply personal data; treat it with care and respect.
- Copy voice: second person, warm, hopeful, encouraging — sunlight and forward motion, never solemn or heavy, never a hype coach. Banned words: "crush," "hack," "optimize," "grind," "level up," plus any funereal/mortality-clock framing. Frame time as *ahead* ("42 summers ahead"), not running out.
- All counter copy must be original and personalized ("You're in summer 43," "~900 weekends ahead with her") — never quote or paraphrase film/book framings of the seasons-remaining idea. The user's own math is the voice.
- Commit style: conventional commits. Small PRs per phase milestone.
- Before claiming any feature done: run it, read the real output/screen, verify the artifact — not just the code.
