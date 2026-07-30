# DESIGN.md — Helm

Visual and copy specification. Pairs with `AGENTS.md`. Where the two disagree, this file wins on anything visual.

---

## 0. The Feeling (read this first, it governs everything)

Helm feels like standing on the deck of a boat at mid-morning, looking at the horizon you're sailing toward. Sun on bright water. Open air. The life you want is out there and you're pointed at it.

The counter is **not** a memento mori. It is a **horizon**. The remaining seasons aren't a clock running down — they're the water ahead of the bow. The whole app is about *pull*, not weight: that life is real, here's your heading, take one small step toward it today.

Three words hold the line on every visual decision: **bright, hopeful, moving.** If a choice makes the app feel solemn, heavy, dark, clinical, or nervous, it's wrong — no matter how well-crafted. When in doubt, choose the version that feels more like sunlight and forward motion.

This supersedes any earlier "instrument and paper / sea-dark / memento mori" direction entirely. That app is gone.

---

## 1. Design Thesis: Daylight on Open Water

One world, lit by the sun. Bright sea-glass water, clean white light, warm sand, a gold sun. Helm is a single bright, airy, optimistic surface — not a dark instrument, not a set of moody materials.

Depth and richness come from **light, softness, and space** — gentle gradients like sun on water, soft shadows, generous air — never from darkness. Where the old spec used near-black to feel weighty, this one uses white space and turquoise light to feel alive.

The Captain's Log is still a distinct, calmer surface — a quiet cove rather than the open bright water of the main app — but it is *warm and light*, not dark. It's the difference between full midday sun and soft shade, not day versus night.

---

## 2. Color Tokens

Named values only. No raw hex in components. The palette is **sea-glass and sunlight**: bright Caribbean water, white, warm sand, gold sun.

### Surfaces (the bright world)
| Token | Hex | Use |
|---|---|---|
| `sky.50` | `#F4FBFC` | App background — near-white with a breath of sky |
| `foam.0` | `#FFFFFF` | Cards, raised surfaces, sheets |
| `sea.100` | `#DBF3F2` | Soft turquoise wash, subtle fills, gradient light |
| `sea.200` | `#A9E4E2` | Inactive ticks, quiet fills, dividers on bright surfaces |
| `sea.400` | `#3FB8B2` | Turquoise mid — secondary accent, section marks |
| `sea.600` | `#1B8A8F` | Deep sea-glass — primary interactive, waypoints, strong strokes |
| `ink.900` | `#0E2A2E` | Primary text — deep teal-ink, never pure black |
| `ink.500` | `#557074` | Secondary text, labels, metadata |

### The calmer surface (Captain's Log)
| Token | Hex | Use |
|---|---|---|
| `sand.100` | `#FBF6EC` | Log background — warm, soft, shaded-not-dark |
| `sand.200` | `#EFE6D4` | Log dividers, entry hairlines |
| `ink.900` | `#0E2A2E` | Log body text (same ink as elsewhere) |
| `ink.500` | `#557074` | Timestamps, metadata |

### Accents (spend sparingly — restraint is the whole game)
| Token | Hex | Use |
|---|---|---|
| `sun.500` | `#F4A924` | The sun-gold. Current-season mark, the needle, today. The one warm hero accent. |
| `sun.300` | `#FCC65E` | Sun highlight, pressed/active warm state |
| `coral.400` | `#F2795B` | Sparingly — a single point of "now"/live warmth when gold isn't enough. Rare. |
| `drift.300` | `#9FB6B8` | Drift states, skipped days, quiet notices. Muted sea-grey. |

### Rules about color
1. **Turquoise is the world; gold is the hero.** Sea-glass (`sea.*`) is structure and direction — it's everywhere, calm. Sun-gold (`sun.500`) marks the one thing that matters most on a screen: the current season, the needle, today. Gold appears on *at most a few elements per screen*. When gold is everywhere, it stops meaning anything.
2. **`drift.300`, not red, is the only "off-track" color. Nothing in this app is ever red.** A missed day is a calm sea, not an alarm.
3. **Never pure black and never pure white text.** Text is `ink.900` (deep teal-ink). It keeps the whole app feeling warm and watery rather than stark.
4. **Depth is light, not shadow-on-dark.** Gradients go from white toward soft turquoise, like sun on water. Shadows are soft, warm, low-opacity — the softness of daylight, never a dark drop.

---

## 3. Typography

Three faces, three jobs. All via `@expo-google-fonts`. The old high-contrast didone (Bodoni) is gone — it read as engraved, solemn, editorial. The new display face is warm, rounded, and optimistic while still feeling premium.

| Role | Face | Why |
|---|---|---|
| Display & numerals | **Fraunces** (soft-serif, high optical size, weight 400–500) | Warm, sunny, characterful serif — friendly and premium at once. The hero number should feel hopeful and human, not etched on brass. |
| Body & UI | **Plus Jakarta Sans** | Clean, modern, warm humanist sans. Reads bright and contemporary, never corporate or clinical. |
| Data & coordinates | **IBM Plex Mono** | Bearings, dates, season ordinals. Coordinates still read as measured — a light technical grounding under all the warmth. |

### Scale (dramatic hierarchy — see taste layer §11)
| Name | Size / Line | Face | Use |
|---|---|---|---|
| `hero` | 96 / 92 | Fraunces 500 | The one hero number per screen (the ordinal, the reveal). Huge on purpose. |
| `display` | 40 / 46 | Fraunces 500 | Screen titles, North Star text |
| `title` | 24 / 30 | Fraunces 500 | Section titles (waypoint cards, sheet prompts) |
| `body` | 17 / 26 | Plus Jakarta Sans 400 | Everything readable |
| `body.strong` | 17 / 26 | Plus Jakarta Sans 600 | Today's degree action |
| `caption` | 13 / 18 | Plus Jakarta Sans 500, +0.04em | Section labels, small print |
| `data` | 13 / 18 | Plex Mono 400, +0.08em | `SUMMER 43 / 75`, dates, bearings |

Letterspace `caption` and `data` in uppercase. The jump from `hero`/`display` down to `body` should be dramatic — big things are big, quiet things are small, nothing lives in the mushy middle.

---

## 4. The Signature: The Season Ring, in Daylight

**The compass rose and the counter are the same object.** It's the one thing the app is remembered by — build it first, and make it beautiful before anything else ships.

Same logic as always, now lit by the sun:

- One tick per season of your expected span, around the full rim
- Seasons lived: solid `sea.400`, calm and clear
- Seasons remaining: soft `sea.200` — present but quiet, the water ahead
- The current season: `sun.500`, clearly heavier and slightly longer — the sun on the water, the *now*
- The needle sits inside, pointing at your North Star bearing — clean, confident, gold-tipped
- Center: the ordinal number in `hero` (this is the hero element), `SUMMER 43 / 75` label in `data` above or below it, North Star text in `display` beneath

It should read as a **bright compass in sunlight** — sea-glass and gold on white — not brass in a cabin. A glance answers both questions: how much water is ahead, and which way am I pointed.

A soft radial lightness behind the ring (white warming toward `sea.100`) is allowed here — sun on water. This is the one place a gentle gradient belongs. Still no cardinal letters (N/E/S/W), no literal compass-card clip-art, no heavy glow. The ring's beauty is in clean geometry and confident color, not decoration.

---

## 5. Motion

Motion feels like **gliding on calm water with momentum** — smooth, buoyant, forward. Not heavy, not damped-and-dark; light and gliding. The old "everything has mass, damped by water" is replaced: think a boat under sail, not a needle fighting oil.

| Moment | Behavior |
|---|---|
| Needle turn (degree completed) | Smooth spring, slight buoyant overshoot, settles ~700ms. The app's one satisfying moment — it should feel like catching the wind. Single soft haptic. |
| Counter reveal (onboarding) | Ticks draw around the ring one season at a time, accelerating like a sunrise coming up, ~2.5s, then the hero number rises and settles. Hopeful, not solemn. This screen is the whole product — the emotional payoff is *possibility*, not gravity. |
| Screen transitions | Soft cross-fade, 240ms. Light and quick. |
| Into the Log | A gentle settle into the calmer sand surface — noticeable but soft, ~350ms. |
| Pressed states | Warm to `sun.300` / gentle scale to 0.98, 80ms. Alive, not flat. |

No confetti, no toasts. Haptic only on the needle turn.

`prefers-reduced-motion`: reveal renders complete, needle jumps to bearing, transitions become instant fades. Loses the drama, keeps everything else.

---

## 6. Screen Specs

Every screen obeys the taste layer (§11): **one hero element, dramatically sized; a calm bright field; generous air; accent on only a few elements.**

**The Helm (home)** — `sky.50` ground with a soft sun-on-water lightness behind the ring. The season ring is the hero, upper two-thirds, the ordinal number huge at its center. Below, on a clean white (`foam.0`) card with soft warm shadow and generous radius: today's One Degree in `body.strong`, and a single sun-gold primary action. The degree is never an empty box — it's a suggested action the user can accept or swap (see AGENTS). Nothing else competes. Bottom nav is a quiet row, not a heavy bar.

**Onboarding** — birthdate (natural month/day/year picker, not a text field) → *counter reveal* (full bleed, bright, no chrome) → optional kids → weekends-left reveal → North Star (a calm, inviting input — you're naming your dream) → suggested waypoints the user confirms/edits (tap, don't type from scratch) → paywall, which appears only after the user has felt something true and hopeful about their own life. Choices are tap targets and chips wherever possible, never raw text fields.

**The Voyage** — the map is the chart is the manager, one screen doing all three jobs. Warm `sand.100` chart ground, humble `ink.500` start dot at the bottom, waypoints as `sea.600` chart marks along a dashed `sea.600` route winding upward, `sun.500` compass-rose star at the top as the destination with the North Star text beneath. A small decorative compass rose in the bottom-left corner sits at watermark opacity — chart craft, not a competing element. Waypoint marks are tappable → a bottom sheet with the waypoint's label, detail, step count (`sea.400` marks toward a `sun.500` next step, same visual language as elsewhere), and a coral Remove action. Header carries Back left, Add-waypoint right at caption weight so the route stays the one clear read (§11.1). Post-onboarding entry is uncluttered: no header, just the map + Continue button. See §10.5 for the map spec in full.

**Captain's Log** — the calmer `sand.100` surface. Entries newest first, `ink.900` body, separated by soft `sand.200` hairlines, dates in `data` at `ink.500`. Weekly First Mate reflections sit in the same stream, marked by a small `sun.500` rule at the left edge. Clean and warm — no cards-in-cards, no bubbles, no avatars. Writing here feels like a quiet moment below deck, still in daylight.

**Share card** — 1080×1350. Bright `sky.50`→`sea.100` sun-on-water ground, the season ring large and precise, the ordinal huge in `hero`, `SUMMER 43 / 75` in mono, North Star line in Fraunces beneath, `Helm` wordmark small at the bottom. This is the distribution engine — it must stop a thumb in a bright, hopeful way and survive screenshot/compression/thumbnail: high contrast against the light ground, nothing under 2px, no text under 24px at export scale. It should look like *someone's dream, posted* — not a mortality stat.

**Settings** — bright, plain list, generous spacing. `Export your log` and `Delete everything` (destructive action in `drift.300`/`coral.400`, never red; confirms in plain warm words, no scary modal).

---

## 7. Layout & Spacing

4pt base, 8pt rhythm. **Generous by default** — air is most of what makes it feel premium (§11). Screen gutter 24 minimum; primary screens breathe more. Section gap 32+. Nothing touches a screen edge. Nothing feels crammed — when unsure, add space.

Radius: soft and generous — cards ~16px, inputs ~12px, buttons ~full/pill for primary actions, full circle on the ring. Corners are friendly, not sharp.

Shadows: soft, warm, low-opacity, like daylight — used to lift white cards off the bright ground. Never a hard dark drop.

Touch targets 44pt minimum. Text contrast: `ink.900` on `sky.50`/`foam.0` clears AA comfortably; `ink.500` for 13pt+ only, never for anything actionable. Gold (`sun.500`) on white passes for large text/marks and graphic elements; for small text on gold, use `ink.900`.

---

## 8. Copy Voice

Second person, present tense, warm and encouraging — a hopeful companion pointing at the horizon, not a solemn instrument and not a hype coach.

- Buttons say what happens: `Mark done`, `Set your North Star`, `Write in the log`.
- Empty log: `Nothing logged yet — the first line is the easiest place to start.`
- Drift: `Been away a few days. Here's one small thing for today.` Warm, no guilt, no alarm.
- The counter speaks in *possibility*: the framing is "here's the water ahead, here's your heading," never "you're running out." "42 summers ahead" over "42 summers left" where it fits naturally.
- Banned: streaks, points, guilt, "crushing it," "grind," "level up," and — still — solemn/funereal framing. No emoji in UI.
- All counter copy is generated from the user's own numbers. Never quote or paraphrase a book or film's version of this idea.

---

## 9. What This App Does Not Have

No streak counter, no badges, no leaderboard, no social feed, no theme picker, no onboarding carousel, no illustrated mascot, no dark/night mode, no clinical dashboard feel, no red, and nothing solemn or heavy. If it feels like a productivity tracker or a mortality clock, it's wrong.

---

## 10. Build Order for Design Surfaces

1. Season ring in daylight — static, correct, genuinely beautiful
2. Counter reveal
3. Share card export
4. Everything else

If the first three aren't good enough that you'd proudly post the card, don't build the fourth.

---

## 10.5 The Journey Map (planned feature — not yet built)

A signature feature to build **after** the core free app is solid. Capturing the direction now so it's not lost and so it's executed reference-first (like the icon), not cold.

**What it is:** a warm, adventurous-but-premium map that lays out the user's journey — a starting point, their Waypoints as marked stops along a route, and their North Star as the destination. It appears just after onboarding as a visual payoff that assembles the user's own inputs (North Star + waypoints) into a picture of their voyage. It teaches the whole mental model — destination → waypoints → the path between — in one glance, with no text. Over time it becomes a living progress surface: waypoints light up / get marked as the user completes steps toward them, turning progress into something worth coming back for.

**Why it matters:** it's the clearest possible explanation of the app's model (the thing users kept finding confusing in words), and it gives progress an emotional home far better than a bare progress line. It leans into the hopeful, adventurous brand.

**Style — the critical call:** warm and adventurous but still premium. NOT a cartoon pirate map (dashed lines, comic X, childish) — that would clash hard with the sea-glass premium brand. Think a refined, slightly weathered nautical chart with warmth: an elegant route line, tasteful waypoint markers, the North Star as a considered destination mark, in the app's sea-glass/sun palette. Adventure of a treasure map, craft of a real chart. Per §11 (taste layer) throughout, and §11.8 — steal the *structure* of a treasure map (start, path, marked stops, destination), never the cartoon skin.

**Scope, phased:**
1. **First: a beautiful STATIC map** of the user's journey — start, their actual waypoints, destination, connected by a route. Get the look world-class before any motion. This is the achievable, high-value first version.
2. **Later: animation** — the route drawing in, waypoints settling (per §11.9 considered-motion).
3. **Later still: achievement-reactive** — waypoints visibly change/light as steps are completed, as ongoing motivation.

**Execution note:** this is the most ambitious visual in the app — closer in size to the season ring than a polish tweak, and exactly the kind of thing that comes back as slop if built cold. Treat it like the icon: decide the visual reference first, build the static version, iterate on the look before adding motion. Its own focused session, not bolted onto other work.

## 11. The Taste Layer (how to make it world-class, not slop)

Tokens make an app *consistent*. These rules make it *good*. Every screen is checked against them before it's called done. This section is as binding as the color table.

**1. One hero per screen, sized dramatically.** Each screen has exactly one element the eye lands on first, and it is *much* bigger than everything else — the ordinal number, the reveal, the North Star. Everything else is deliberately quiet and small. The first Helm build failed by giving four things equal weight on one screen. If two things compete to be the hero, one of them is wrong.

**2. Restraint with the accent.** Sun-gold appears on at most a few elements per screen — ideally one. A screen where everything is colored is a screen with no focus. Most of the surface is calm sea-glass and white. The rare warm mark is what the eye is drawn to; protect its rarity.

**3. Air is the premium.** Generous margins and white space do more for "world-class" than any single element. Nothing touches an edge, nothing is crammed, related things group with space around the group. When a screen feels off, the fix is usually *more space*, not more design.

**4. Dramatic type hierarchy.** Big things are big, small things are small, nothing lives in the mushy middle. A screen should have an obvious first-read, second-read, third-read. Weak hierarchy is the fastest way to look like a wireframe.

**5. Tap, don't type.** Primary choices are tap targets — chips, pickers, cards, suggestions the user confirms — never an empty text field the user has to fill from nothing. Empty boxes are friction and they look unfinished. (This is also why the daily degree is *suggested*, not blank.)

**6. Real depth through light.** Soft warm shadows, gentle sun-on-water gradients, friendly radii. The app should feel physical and lit, like a bright morning — never flat, never a dark void. Depth comes from light, never from darkness.

**7. The instrument is real, never an icon.** The compass reads like a genuine, considered instrument in sunlight — clean geometry, confident color, correct proportion — not a clip-art compass or an emoji. If it looks decorative rather than functional, it's wrong.

**8. Steal the bones, not the skin.** When working from a reference, take its *structure* — hierarchy, spacing, restraint, depth — never its palette or mood. Helm's mood is bright sea-glass daylight and forward hope. A reference's blue-tech or dark-moody skin never overrides that.

**9. Considered motion is part of the premium feel — but rare and meaningful, never decorative.** Elements that *draw or settle into being* rather than popping in flat are a signature of the app's craft — the season ticks appearing one at a time in the counter reveal (§5) is the reference example: it feels physical and intentional, and it fits the "charting your course" metaphor rather than just decorating. Extend this treatment deliberately to a few high-value moments, not everywhere. The reason it lands is that it's *rare* — if every element on every screen animates, it goes from premium to busy and slow. So: a small entrance/settle animation at moments that carry weight; static everywhere else. When building a new surface, ask whether one considered animation would make it feel more crafted — and if the honest answer is no, leave it still. Priority surfaces to carry this: the **share card assembling when opened** (the ring, then the number, then the North Star settling in — it's the distribution artifact, worth the polish) and **degree cards settling in** rather than appearing instantly. Respect `prefers-reduced-motion` everywhere (§5): these are enhancements, never load-bearing.

**The test for any screen:** does it feel like a bright, hopeful morning on the water, with one clear thing to look at and room to breathe? If yes, ship it. If it feels heavy, busy, flat, cramped, or solemn — it's not done, regardless of how correct the code is.
