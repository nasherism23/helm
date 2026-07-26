# DESIGN.md — Helm

Visual and copy specification. Pairs with `AGENTS.md`. Where the two disagree, this file wins on anything visual.

---

## 1. Design Thesis: Instrument and Paper

Helm is built from two materials, and the app moves between them deliberately.

**Instrument** — the navigation surfaces. Deep sea-dark, glass, engraved brass. This is the Helm, the Chart, the share card. Cold, precise, weighty. You *read* an instrument.

**Paper** — the Captain's Log. Warm chart stock, ink, chart-symbol magenta. Soft, worn, human. You *write* on paper.

This is not a light/dark theme toggle. It is a material change with meaning: navigating vs. recording. Never render an instrument surface on paper or vice versa, and never offer the user a theme switch — the material is the information.

---

## 2. Color Tokens

Named values only. No raw hex in components.

### Instrument (default surfaces)

The field is polished metal over deep water in daylight, not a dark-mode surface. Values below have been tuned so the app reads as an intentional instrument — with visible structural bezels and ivory numerals — rather than faint text on near-black.

| Token | Hex | Use |
|---|---|---|
| `sea.900` | `#0D1822` | App background, deepest field (warm slate) |
| `sea.800` | `#152331` | Raised surfaces, cards, sheets |
| `sea.700` | `#26394C` | Borders, dividers, engraved bezel structure |
| `sea.glass` | `#304E68` | Compass glass, subtle highlights |
| `foam` | `#ECE7D6` | Primary text on instrument (warm ivory, engraved-numeral read) |
| `foam.dim` | `#A69C88` | Secondary text, labels |

### Paper (Log surfaces only)
| Token | Hex | Use |
|---|---|---|
| `chart.100` | `#F2EADA` | Log background |
| `chart.200` | `#D4C6A3` | Rules, aged edges, entry dividers |
| `ink` | `#1A1811` | Log body text (warm graphite, reads like actual ink) |
| `ink.dim` | `#6B5F45` | Timestamps, metadata |

### Accents (spend sparingly)
| Token | Hex | Use |
|---|---|---|
| `brass` | `#D4A83A` | The needle. The active season tick. The confident structural line. |
| `brass.dim` | `#927424` | Needle shadow, pressed state |
| `brass.hairline` | `#4A3B15` | Engraved bezel rings and structural hairlines that need brass presence without the current-season tick's weight |
| `signal` | `#D6337E` | Today. On instrument surfaces. |
| `signal.paper` | `#B01C5E` | Today. On paper surfaces (contrast-corrected). |
| `fog` | `#5B7A8C` | Drift states, skipped days, quiet notices |

### Two rules about accents
1. **Brass is structural, magenta is temporal.** Brass marks your instrument and your direction. Magenta marks *now* — today's degree, the current season tick, the live entry. Nothing else is ever magenta.
2. **`fog`, not red, is the drift color.** A missed day is weather, not an error. Nothing in this app is ever red.

*Why magenta:* real nautical charts print their symbology in magenta over buff paper — it is the actual ink of navigation, not a decorative choice. It also keeps the palette out of the navy-and-gold cliché that every sailing brand lands on.

---

## 3. Typography

Three faces, three jobs. All via `@expo-google-fonts`.

| Role | Face | Why |
|---|---|---|
| Display & numerals | **Bodoni Moda** | High-contrast didone — the engraved lettering on brass sextant scales and barometer dials. The counter numbers are the app's hero object; they need to look etched, not typed. |
| Body & UI | **Karla** | Grotesque with a little grit. Quiet at small sizes, doesn't read corporate. |
| Data & coordinates | **IBM Plex Mono** | Bearings, dates, season ordinals, degree counts. Coordinates should read as measured, not written. |

### Scale
| Name | Size / Line | Face | Use |
|---|---|---|---|
| `counter` | 88 / 88 | Bodoni Moda 400 | The reveal number. One per *surface*, never two in the same view. |
| `display` | 40 / 46 | Bodoni Moda 400 | Screen titles, North Star text |
| `title` | 24 / 32 | Bodoni Moda 500 | Heading labels |
| `body` | 17 / 26 | Karla 400 | Everything readable |
| `body.strong` | 17 / 26 | Karla 600 | Today's degree action |
| `caption` | 13 / 18 | Karla 500, +0.06em | Section labels, small print |
| `data` | 13 / 18 | Plex Mono 400, +0.08em | `SUMMER 43 / 75`, dates, bearings |

Letterspace all `caption` and `data` in uppercase. Never letterspace Bodoni — it's already doing the work.

The `counter` rule keeps its teeth by counting *views*: the onboarding reveal and the exported share card are the two surfaces that render at counter scale, seen at different moments and never together. The home screen's Season Ring earns its own hero number at `display` scale — present but not shouting, since it is seen daily. What is never allowed is two counter-scale numbers in the same field of view; that is what protects the reveal number's specialness.

---

## 4. The Signature: The Season Ring

**The compass rose and the counter are the same object.** This is the one thing the app is remembered by; build it before anything else.

The compass bezel is not degree markings. It is your life:

- Two engraved brass hairline rings (`brass.hairline`) frame the tick band — an outer bezel at the rim and an inner bezel just inside the tick length. They read as structure, not decoration.
- One tick per season of your expected span, around the full rim
- Seasons lived: solid `sea.700`, thin
- Seasons remaining: hollow, `foam.dim` at 40% opacity
- Every tenth tick is a decade marker — 50% longer, heavier, `foam` when lived and `foam.dim` when remaining — so year-quantum reads at a glance without turning the ring into a chart
- The current season: `brass`, weight and length nearly doubled, with a small brass pip just inside the inner bezel aligned to the tick. This is the "you are here" mark
- The needle is composed as an overlay so its turn can run on the UI thread: tapered brass head, dark counterweight tail, a dark hub with a brass bezel and a small brass centre pip. It reads as a real mechanical needle, not a bar dropped over the compass. See DESIGN §5 for the motion.
- Center reads `SUMMER 43 / 75`, with the ordinal itself in `display` (or `counter` at share-card scale) and the labels in small mono around it. The number is what the eye lands on; the labels give it its units. Directly beneath it, the North Star text — in `title` at home scale and `display` at share-card scale, capped at two lines. It scales with the ring so the stack always fits inside the visual bounds; a wrapping North Star must never bleed onto the surface beneath the ring.

So a glance at the home screen answers both questions at once: how much is left, and which way am I pointed. Nothing else on that screen competes.

**Do not** add a gradient, a glow, a compass card image, or cardinal letters (N/E/S/W). The ring is the ornament.

---

## 5. Motion

Everything moves like it has mass and is damped by water.

| Moment | Behavior |
|---|---|
| Needle turn (degree completed) | Spring, overshoots ~4°, settles over ~900ms. This is the app's one satisfying moment — tune it until it feels physical. |
| Counter reveal (onboarding) | Ticks draw around the ring one season at a time, accelerating, ~2.5s total, then the number fades up. Let it be slow. This screen is the entire product. |
| Screen transitions | Cross-fade, 240ms. No slide, no scale. |
| Paper ↔ Instrument | The material change gets a 400ms cross-dissolve — the only transition allowed to be noticeable. |
| Pressed states | Opacity to 0.7, 80ms. No scale bounce. |

No toasts. No confetti. No haptic on anything except the needle turn (single soft impact).

`prefers-reduced-motion`: needle jumps to final bearing, counter reveal renders complete, all transitions become instant fades. The app must lose nothing but the drama.

---

## 6. Screen Specs

**The Helm (home)** — `sea.900`. Season ring occupies the upper two-thirds, centered. Below it, today's degree in `body.strong` on a `sea.800` card with 4px radius, and a single full-width action: `Mark done`. Nothing else. No tab bar visible on this screen — navigation is a single small icon row that appears on scroll.

**Onboarding** — Sequence: birthdate → *counter reveal* (full bleed, no chrome, no skip button for 2.5s) → optional kids → weekends-left reveal → North Star input (paper surface — you're writing) → AI generates headings → paywall. The paywall appears only after the user has seen something true about their own life.

**The Chart** — North Star at top in `display`. Headings as a vertical list, each with its own accumulated degrees rendered as a short course line of small brass marks. Route metaphor stays subtle: a thin `sea.700` line connecting them, nothing more.

**Captain's Log** — Full paper. `chart.100` ground, `ink` body, entries separated by a single `chart.200` hairline with the date in `data` at `ink.dim`. Weekly First Mate reflections sit in the same stream, marked only by a small magenta rule at the left edge. No cards, no bubbles, no avatars.

**Share card** — 1080×1350. `sea.900`, the season ring rendered large and precise, `SUMMER 43 / 75` in mono, the North Star line in Bodoni beneath. `Helm` wordmark small at the bottom in `caption`, `foam.dim`. It must survive being screenshotted, compressed, and viewed at thumbnail size — so: high contrast, no thin hairlines under 2px, no text smaller than 24px at export scale.

**Settings** — Instrument surface, plain list, no icons. Includes `Export your log` and `Delete everything` (the destructive action is `fog`, not red — and it confirms in plain words, not a scary modal).

---

## 7. Layout & Spacing

4pt base, 8pt rhythm. Screen gutter 24. Section gap 32. **Hero gap 56** — the outer breathing room for the app's signature moments (the ring at the top of home, the counter number on the reveal, the North Star input in onboarding). Prefer `hero` over `section` when a surface has to earn "instrument on a page, not screenshot of a form" — cramped breathing room is the difference between wireframe and product. Radius: 4px on cards, 2px on inputs, full circle on the ring — nothing else is rounded. Borders are 1px `sea.700`; never use shadows on instrument surfaces (glass doesn't cast one), never use borders on paper (use whitespace and hairline rules). A single `brass.hairline` border around a card carries the "engraved bezel" language and is allowed on instrument surfaces.

Touch targets 44pt minimum. Text contrast: `foam` on `sea.900` and `ink` on `chart.100` both clear AA at body size; `foam.dim` is for 13pt+ only, never for anything actionable. Primary actions use `brass` fill with `sea.900` label — brass is now allowed on the app's most important action per screen, not only on the ring.

---

## 8. Copy Voice

Second person, present tense, unhurried. The app is a quiet instrument, not a coach.

- Buttons say what happens: `Mark done`, `Set your North Star`, `Write in the log`. The verb survives into the result.
- Empty log: `Nothing logged yet. The first entry is usually the hardest one.`
- Drift: `You've been off the log for six days. Here's a smaller degree for today.` No apology, no guilt, no exclamation marks.
- Failed AI call: `Couldn't reach the first mate. Your degree is waiting offline — try again in a minute.`
- Never: streaks, points, "you're crushing it," "let's get started," emoji, or exclamation marks anywhere in the product.
- All counter copy is generated from the user's own numbers. Never quote or paraphrase a book or film's version of this idea.

---

## 9. What This App Does Not Have

Listed so it stays true under pressure: no streak counter, no badges, no leaderboard, no social feed, no theme picker, no onboarding carousel, no illustrated mascot, no gradient, no glassmorphism, no red.

---

## 10. Build Order for Design Surfaces

1. Season ring component (static, correct, beautiful)
2. Counter reveal animation
3. Share card export
4. Everything else

If the first three aren't good enough that you'd post the card yourself, don't build the fourth.
