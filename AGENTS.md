# AGENTS.md — Helm

> AI-assisted memento mori + intentional living app. Nautical theme. Working title: **Helm**.
> One-line pitch: *Helm computes your remaining seasons from your own life — then turns the life you want into one small course correction per day.*

---

## 1. Product Overview

Helm has two layers:

1. **The Counter (free, on-device, zero API cost)** — Stark, beautiful visualization of remaining time: summers left, seasons left, estimated weekends before kids turn 18. This is the viral hook and the share-card engine.
2. **The First Mate (paid, AI-powered)** — User writes their North Star (the life they want) once. AI breaks it into 3–4 **Headings** (life domains) and generates one atomic daily action (**One Degree**) that takes ≤5 minutes. Weekly, AI reads the captain's log and reflects patterns back.

### Non-negotiable product principles
- **No streaks. No shame. No gamification.** Missed days are "drift," and the app responds with one gentle course correction, never a broken chain.
- **Free tier must be genuinely useful standalone** — it is the marketing engine.
- **The paid wall is effort, not features**: free users can write their own daily actions manually; paid users have the AI do it.
- Tone throughout: calm, weighty, warm. Think ship's log, not productivity dashboard.

---

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| App | Expo (latest SDK) + React Native + TypeScript | Match BidMonster conventions where sensible |
| Builds | EAS | Dev machine is a 2018 Intel MacBook — **never require local native builds**; all builds go through EAS |
| Local data | expo-sqlite (or AsyncStorage for simple keys) | Free tier is **local-first**; app fully works offline |
| Backend | Supabase (Postgres + Auth + Edge Functions) | Only required for paid tier + sync |
| AI | Anthropic API, called **only from Supabase Edge Functions** | Never ship an API key in the client. Ever. |
| Models | Haiku for daily One Degree generation; Sonnet for weekly log reflection and onboarding heading generation | Cost target: ≤ $0.15/paid user/month |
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

headings (
  id uuid pk, user_id uuid fk, north_star_id uuid fk,
  label text not null,                   -- e.g. "Live near water"
  detail text,
  sort int, active bool default true
)

degrees (                                -- daily atomic actions
  id uuid pk, user_id uuid fk, heading_id uuid fk,
  action text not null,                  -- "Text the realtor one question"
  source text check (source in ('ai','manual')),
  assigned_date date not null,
  completed_at timestamptz,              -- null = not done; no failure states
  unique (user_id, assigned_date)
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

### `generate-headings` (Sonnet, one-time at onboarding)
Input: north star text. Output: strict JSON `{ headings: [{ label, detail }] }`, 3–4 items.
Prompt rules: headings are identity-level domains, not tasks. No productivity jargon.

### `generate-degree` (Haiku, daily, ~800 in / ~150 out tokens)
Input: headings, last 7 degrees + completion status, last 3 log entries (truncated), day of week.
Output: strict JSON `{ heading_id, action, why }`.
Constraints in prompt: action must be doable in ≤5 minutes, concrete, physically startable today, never "reflect on" or "think about." Rotate headings; if user drifted, make the action smaller, not bigger.

### `weekly-reflection` (Sonnet, weekly, ~2K in / ~400 out)
Input: the week's log entries + degree history. Output: short prose reflection (≤120 words) in ship's-log voice. Surfaces one pattern, asks zero questions, prescribes nothing.

### Cost guardrails
- Rate limit: 2 degree generations/day, 1 reflection/week per user (server-enforced).
- Free users: 1 lifetime `generate-headings` call (the onboarding taste), then wall.
- Log all token usage to a `usage` table; alert if any user exceeds $0.50/month.

---

## 5. Screens (MVP)

1. **The Helm (home)** — Animated compass rose. Today's One Degree front and center. Seasons counter in corner as coordinates ("Summer 43 of ~75"). Tap the degree → mark done → needle visibly turns.
2. **Onboarding** — Birthdate → the counter reveal (this moment must land hard; slow, cinematic) → optional kids' ages → "weekends left" reveal → write North Star → AI generates headings (the free taste) → paywall shows *after* the magic.
3. **The Chart** — North Star + headings; degree history plotted as small course corrections along a route line.
4. **Captain's Log** — Plain text entries, newest first. Weekly reflection appears as a distinct "First Mate" entry (paid).
5. **Share Card** — Compass rose + "X summers left" or "Steering toward: [north star]" over navy/brass. One tap to save/share. Free tier feature, watermarked "Helm" subtly.
6. **Settings** — Prompt time, life expectancy, kids, subscription management, export data (JSON), delete everything.

---

## 6. Design System

**Full spec lives in `DESIGN.md` — it is authoritative on anything visual. Summary:**

- **Two materials:** Instrument (navy/brass/glass) for navigation surfaces, Paper (chart stock/ink) for the Captain's Log. Not a theme toggle — a meaningful material change.
- **Palette:** `sea.900` `#06121F`, `sea.800` `#0A1828`, chart paper `#F2EADA`, brass `#C9A227` (needle only), chart-magenta `#D6337E` (marks *now* only), fog `#5B7A8C` for drift. **No red anywhere in the product.**
- **Type:** Bodoni Moda (display + numerals, engraved-instrument feel), Karla (body/UI), IBM Plex Mono (coordinates and data). All via expo-google-fonts.
- **Signature element:** the Season Ring — the compass bezel *is* the counter, one tick per season, current season in brass. Build this first.
- **Motion:** damped, physical, no bounce. Reduced motion loses drama and nothing else.
- The counter reveal and the share card are the two highest-craft surfaces in the app. Spend disproportionate effort there.

---

## 7. Build Phases

**Phase 1 — The Counter (ship this first, fully free)**
Onboarding, seasons math, kids math, home screen with static compass, share card, daily notification with a rotating reflection line. No backend, no auth, no AI. This alone is App Store-submittable.

**Phase 2 — Manual steering**
Headings (manually written), manual daily degree, captain's log, compass animation. Still fully local.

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
- All user data exportable and deletable (Settings). This is a mortality app; treat the data with the gravity the subject deserves.
- Copy voice: second person, plain, unhurried. Banned words: "crush," "hack," "optimize," "grind," "level up."
- All counter copy must be original and personalized ("You are in summer 43," "You may have ~900 weekends left with her") — never quote or paraphrase film/book framings of the mortality-count idea. The user's own math is the voice.
- Commit style: conventional commits. Small PRs per phase milestone.
- Before claiming any feature done: run it, read the real output/screen, verify the artifact — not just the code.
