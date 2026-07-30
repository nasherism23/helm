import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { useReducedMotion } from '@/motion/useReducedMotion';
import { colors, typography } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

/**
 * The Journey Map — DESIGN §10.5.
 *
 * A warm nautical chart of the user's voyage. Start at the bottom,
 * their Waypoints as marked stops along a hand-drawn dashed route
 * winding upward, their North Star at the top as the destination with
 * an 8-point compass-rose star.
 *
 * Palette translation (the whole risk — §11.8):
 * - Ground: flat `sand.100` warm ivory (the Log surface — in-brand
 *   and already known to the user, so the chart doesn't read as a
 *   different theme). Flat rather than gradient so the map continues
 *   seamlessly under the floating footer without a visible seam.
 * - Watermark: a large, centred `sea.600` compass card at very low
 *   opacity — atmospheric chart character behind everything else,
 *   never a foreground element.
 * - Route: `sea.600` deep sea-glass, dashed with round caps — reads
 *   as a plotted course rather than a pen scribble.
 * - Waypoint marks: `sea.600` outer + `sand.100` inner + `sea.600`
 *   centre pip — a small chart coordinate mark, not a clip-art dot.
 * - Destination: `sun.500` 8-point compass rose (long cardinal +
 *   shorter intercardinal spikes with a small centre disc). The one
 *   hero accent on the screen, sized to pull the eye first.
 * - Start: humble `ink.500` dot, labelled "START" in caption case.
 *
 * The chart is intentionally uncluttered — no textured background, no
 * decorative flourishes, no simulated torn edges. §11.8: steal the
 * bones (start → path → marks → destination + compass star), never
 * the brown/torn/cartoon skin.
 *
 * Empty state (no waypoints) is handled by the parent screen with an
 * inviting message rather than rendering a stub map — a chart with
 * only a start and a destination reads as "nothing to plot yet."
 *
 * Entry animation (§11.9) — when `assembleOnMount` is true, the route
 * draws itself in sequence: each segment reveals via a strokeDashoffset
 * animation from START outward, waypoint markers fade in as the line
 * touches them, and the destination compass rose arrives with the last
 * beat. Labels for waypoints + destination fade in together with the
 * destination. Paced so a typical 4-waypoint chart settles around 2.5–
 * 2.8s — deliberate, watchable, cinematic on first open but still
 * pleasant on repeat opens. Reduced motion renders the map complete
 * without animation.
 *
 * Reached state (§10.5 achievement layer) — `reachedCount` toggles
 * per-segment styling: solid + bright sea-glass for the trail behind
 * the traveler, dashed + faded for the water ahead. Marker glyphs
 * swap from open sea-glass ring (ahead) to filled sun-gold disc
 * (reached). Opacity transitions smoothly when reachedness flips
 * after entry; the dasharray flip lands on the next render.
 */

export type MapWaypoint = { id: number; label: string };

type Props = {
  northStar: string;
  waypoints: readonly MapWaypoint[];
  width: number;
  height: number;
  /**
   * Tap on a waypoint mark. Optional — omit and the marks render as
   * static chart glyphs. Provided by Voyage so the same map can double
   * as the waypoint management surface (DESIGN §6).
   */
  onWaypointPress?: (id: number) => void;
  /** Tap on the destination star or its label — routes to NS editor. */
  onNorthStarPress?: () => void;
  /**
   * How many waypoints (contiguous from START) have been marked reached.
   * 0 = nothing reached yet, everything ahead. `waypoints.length` = all
   * waypoints reached, only the North Star still ahead. Segments and
   * markers before `reachedCount` render solid + bright (behind you);
   * the rest render dashed + faded (still ahead). Enforced-contiguous
   * so the solid trail flows from the start outward without gaps.
   */
  reachedCount?: number;
  /**
   * When true, the route draws itself in sequence on mount — segment
   * by segment from START to destination, each waypoint marker fading
   * in as the line reaches it, the North Star arriving last. Total
   * time scales with the waypoint count and stays under ~2s. Reduced
   * motion renders the map complete without animation. Defaults to
   * false so a passive preview render stays static.
   */
  assembleOnMount?: boolean;
};

// Tap target radius for interactive marks — larger than the visual
// glyph so a fingertip catches even near the outer ring.
const WAYPOINT_TAP_RADIUS = 26;
const DESTINATION_TAP_RADIUS = 48;

// Inset the chart from its container so labels have room to breathe.
const PADDING_X = 32;
const PADDING_TOP = 96;
const PADDING_BOTTOM = 80;

// Route-alternation offset (as a fraction of usable width) — how far
// waypoints swing off the vertical centreline so the route winds.
const WIND_OFFSET_RATIO = 0.32;

// Mark sizes tuned for readability at ~360px chart width. All values
// scale proportionally when the chart is rendered larger.
const START_RADIUS = 5;
const WAYPOINT_OUTER = 9;
const WAYPOINT_INNER = 5.5;
const WAYPOINT_CENTRE = 2.5;
const DESTINATION_STAR_RADIUS = 34;
const DESTINATION_CENTRE_RADIUS = 5;

// Chart compass rose — a large, centred watermark sitting behind the
// whole composition (§11.1, §11.8). A compass CARD (concentric rings +
// graduated degree ticks + wind-point spikes at cardinals and inter-
// cardinals), distinct from the destination compass STAR at the top of
// the map (which is the hero navigational mark). Sea-glass only — no
// warm accent — so it never competes with the sun-gold destination for
// the eye. Rendered faint enough that the dashed route + waypoint marks
// always read as the clear foreground, and the rose reads as atmospheric
// chart character rather than clutter. If the route and the rose ever
// visually fight, the rose loses — drop opacity further before touching
// the route.
//
// Radius scales with the chart's usable area so the rose fills a
// generous share of the centre without cropping at either edge; on
// tall screens it's bounded by width, on short screens by height.
const ORNAMENT_OPACITY = 0.11;
// Ratios of the chart's usable width / height that the rose diameter
// spans. Diameter = 2 × radius, so 0.9 of width means the rose reaches
// most of the way to the horizontal padding lines.
const ORNAMENT_WIDTH_RATIO = 0.9;
const ORNAMENT_HEIGHT_RATIO = 0.68;

// Entry animation — the route drawing itself when the map opens. Per
// DESIGN §11.9 (considered motion): rare, meaningful, buoyant. Timed
// deliberately — opening Voyage should feel like a course being charted
// in front of you, watchable rather than glanced past. Each segment
// takes ~0.6s and staggers so the pen keeps moving without a pause;
// the whole sequence lands around 2.5–2.8s for a typical 4-waypoint
// chart. Long enough to enjoy on the first open, short enough to stay
// pleasant on the tenth. If it ever starts to feel like a wait, that
// is the ceiling — trim rather than push further.
const SEGMENT_DRAW_MS = 620;
const SEGMENT_STAGGER_MS = 380;
const CROSSFADE_MS = 280;
const MARKER_APPEAR_MS = 420;
// Marker begins fading in slightly before its incoming segment finishes
// drawing, so the line and the marker land as one continuous beat
// rather than as two separate events.
const MARKER_APPEAR_LEAD_MS = 100;
const DESTINATION_APPEAR_MS = 620;
const DESTINATION_APPEAR_LEAD_MS = 120;

type Point = { x: number; y: number };

const layoutPoints = (
  width: number,
  height: number,
  waypointCount: number,
): { start: Point; waypoints: Point[]; destination: Point } => {
  const centreX = width / 2;
  const usableWidth = width - PADDING_X * 2;
  const usableHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const swing = usableWidth * WIND_OFFSET_RATIO;

  const start: Point = { x: centreX, y: height - PADDING_BOTTOM };
  const destination: Point = { x: centreX, y: PADDING_TOP };

  const waypoints: Point[] = Array.from({ length: waypointCount }, (_, i) => {
    // Evenly distribute waypoints along the vertical between start and
    // destination. `t` goes from 0 (near start) → 1 (near destination).
    const t = (i + 1) / (waypointCount + 1);
    const y = height - PADDING_BOTTOM - t * usableHeight;
    // Alternate left/right of centre; first waypoint (i=0) goes right so
    // the route sweeps rightward first, which reads as forward motion
    // on left-to-right reading cultures.
    const x = i % 2 === 0 ? centreX + swing : centreX - swing;
    return { x, y };
  });

  return { start, waypoints, destination };
};

// Catmull-Rom → cubic bezier through arbitrary points. Emitted as
// PER-SEGMENT paths (one bezier per consecutive pair) rather than a
// single joined path so each segment can style independently — a
// reached segment goes solid + bright, an unreached segment stays
// dashed + faded, and the entry animation can draw them in sequence.
// Control points still use neighbouring points on both sides, so the
// segments join smoothly and read as one hand-plotted line at rest.
type Segment = { d: string; length: number };

const segmentsThrough = (points: readonly Point[]): Segment[] => {
  if (points.length < 2) return [];
  const tension = 0.5;
  const segments: Segment[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const p0 = points[i - 2] ?? points[i - 1]!;
    const p1 = points[i - 1]!;
    const p2 = points[i]!;
    const p3 = points[i + 1] ?? points[i]!;
    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    const d = `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    // Chord length + a small tension-derived overhead approximates the
    // arc length closely enough for the entry animation's timing —
    // exact bezier length would need integration and isn't worth it.
    const chord = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const length = chord * 1.05;
    segments.push({ d, length });
  }
  return segments;
};

// Classic 8-point compass rose: long cardinal spikes (N/E/S/W) alternate
// with shorter intercardinal spikes (NE/SE/SW/NW), each separated by an
// inner valley — 16 alternating points total.
const compassRosePoints = (cx: number, cy: number, r: number): string => {
  const cardinalR = r;
  const intercardinalR = r * 0.5;
  const valleyR = r * 0.16;
  const pts: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    let radius: number;
    if (i % 2 === 1) {
      radius = valleyR;
    } else if (i % 4 === 0) {
      radius = cardinalR;
    } else {
      radius = intercardinalR;
    }
    pts.push(
      `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return pts.join(' ');
};

export function JourneyMap({
  northStar,
  waypoints,
  width,
  height,
  onWaypointPress,
  onNorthStarPress,
  reachedCount = 0,
  assembleOnMount = false,
}: Props) {
  const reduced = useReducedMotion();
  const animate = assembleOnMount && !reduced;
  const {
    start,
    waypoints: waypointPoints,
    destination,
  } = layoutPoints(width, height, waypoints.length);
  const allRoutePoints: Point[] = [start, ...waypointPoints, destination];
  const segments = segmentsThrough(allRoutePoints);
  // Clamp to a sane range in case the caller passes something odd.
  const clampedReached = Math.max(0, Math.min(reachedCount, waypoints.length));
  // Marker/destination timing is derived from segment index so the
  // whole sequence stays in phase — line reaches the marker and the
  // marker fades in as one beat.
  const destinationIndex = segments.length - 1;

  // Waypoint + destination labels fade in together as the destination
  // arrives. Keeping them tied to a single shared value avoids per-
  // label mounting complexity; the START label stays static since
  // it's the reference point that's always there.
  const labelsOpacity = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    const labelStart = Math.max(
      0,
      destinationIndex * SEGMENT_STAGGER_MS + SEGMENT_DRAW_MS - DESTINATION_APPEAR_LEAD_MS,
    );
    labelsOpacity.value = withDelay(labelStart, withTiming(1, { duration: DESTINATION_APPEAR_MS }));
  }, [animate, destinationIndex, labelsOpacity]);
  const labelAnimatedStyle = useAnimatedStyle(() => ({ opacity: labelsOpacity.value }));

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect width={width} height={height} fill={colors.sand[100]} />

        {/* Chart compass rose — a faint, large watermark drawn first so
            everything else (route + marks + destination) sits clearly on
            top. Centred on the chart so it's balanced and fully in-frame
            on every device; sized to fill much of the centre without
            reaching the padding lines. */}
        <CompassRoseOrnament
          cx={width / 2}
          cy={height / 2}
          radius={Math.min(
            ((width - PADDING_X * 2) * ORNAMENT_WIDTH_RATIO) / 2,
            ((height - PADDING_TOP - PADDING_BOTTOM) * ORNAMENT_HEIGHT_RATIO) / 2,
          )}
        />

        {/* Route, drawn as per-segment paths so each segment can carry
            its own reached-vs-ahead styling. Segments before the
            reached front render solid + bright (the water you've
            sailed); the rest render dashed + faded (the water ahead).
            On mount, each segment draws in sequence via a stroke-
            dashoffset animation; the target style crossfades in as the
            draw layer fades out (§11.9). */}
        {segments.map((seg, i) => (
          <AnimatedSegment
            key={`seg-${i}`}
            segment={seg}
            index={i}
            isReached={i < clampedReached}
            animate={animate}
          />
        ))}

        {/* Start: humble dot. */}
        <Circle cx={start.x} cy={start.y} r={START_RADIUS} fill={colors.ink[500]} />

        {/* Waypoint marks — reached render as a solid gold disc,
            unreached as the sea-glass chart ring. Fade in as the
            preceding segment finishes drawing on entry. */}
        {waypointPoints.map((p, i) => (
          <AnimatedMark
            key={waypoints[i]!.id}
            cx={p.x}
            cy={p.y}
            segmentIndex={i}
            isReached={i < clampedReached}
            animate={animate}
          />
        ))}

        {/* Destination compass rose — the hero. Fades in after the
            last segment draws. */}
        <AnimatedDestination
          cx={destination.x}
          cy={destination.y}
          segmentIndex={destinationIndex}
          animate={animate}
        />
      </Svg>

      {/* Labels layered over the SVG as RN <Text> so they get native
          font rendering + adjustsFontSizeToFit for the North Star. */}
      <Text style={[styles.startLabel, { top: start.y + START_RADIUS + 8, left: 0, width }]}>
        START
      </Text>

      {waypointPoints.map((p, i) => {
        const wp = waypoints[i]!;
        const isRight = p.x > width / 2;
        return (
          <Animated.Text
            key={wp.id}
            style={[
              styles.waypointLabel,
              {
                // Labels sit horizontally offset from the marker on the
                // opposite side so the label doesn't wander off the chart.
                top: p.y - typography.body.lineHeight / 2,
                left: isRight ? PADDING_X : p.x + WAYPOINT_OUTER + 10,
                right: isRight ? width - (p.x - WAYPOINT_OUTER - 10) : PADDING_X,
                textAlign: isRight ? 'right' : 'left',
              },
              labelAnimatedStyle,
            ]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {wp.label}
          </Animated.Text>
        );
      })}

      <Animated.Text
        style={[
          styles.destinationLabel,
          {
            top: destination.y + DESTINATION_STAR_RADIUS + 20,
            left: PADDING_X,
            width: width - PADDING_X * 2,
          },
          labelAnimatedStyle,
        ]}
        numberOfLines={3}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {northStar}
      </Animated.Text>

      {/* Interactive tap targets — invisible circles layered over the
          SVG glyphs. Larger radius than the visual mark so a fingertip
          catches even off-centre. Only rendered when the caller wires
          the handler, so a static map has no ghost hit-boxes. */}
      {onWaypointPress
        ? waypointPoints.map((p, i) => {
            const wp = waypoints[i]!;
            return (
              <Pressable
                key={`tap-${wp.id}`}
                onPress={() => onWaypointPress(wp.id)}
                style={({ pressed }) => [
                  styles.tapTarget,
                  {
                    top: p.y - WAYPOINT_TAP_RADIUS,
                    left: p.x - WAYPOINT_TAP_RADIUS,
                    width: WAYPOINT_TAP_RADIUS * 2,
                    height: WAYPOINT_TAP_RADIUS * 2,
                    borderRadius: WAYPOINT_TAP_RADIUS,
                  },
                  pressed && styles.tapTargetPressed,
                ]}
              />
            );
          })
        : null}
      {onNorthStarPress ? (
        <Pressable
          onPress={onNorthStarPress}
          style={({ pressed }) => [
            styles.tapTarget,
            {
              top: destination.y - DESTINATION_TAP_RADIUS,
              left: destination.x - DESTINATION_TAP_RADIUS,
              width: DESTINATION_TAP_RADIUS * 2,
              height: DESTINATION_TAP_RADIUS * 2,
              borderRadius: DESTINATION_TAP_RADIUS,
            },
            pressed && styles.tapTargetPressed,
          ]}
        />
      ) : null}
    </View>
  );
}

function AnimatedSegment({
  segment,
  index,
  isReached,
  animate,
}: {
  segment: Segment;
  index: number;
  isReached: boolean;
  animate: boolean;
}) {
  // Target style opacity: 1 for the confident, reached trail; 0.55 for
  // the faded "water ahead" dashed portion.
  const targetOpacity = isReached ? 1 : 0.55;

  // Three shared values per segment: dashoffset on the draw layer
  // (animates length → 0 to reveal the line), opacity on the target
  // layer (0 → targetOpacity as the draw layer fades out), and opacity
  // on the draw layer (1 → 0 to hand off cleanly).
  const dashOffset = useSharedValue(animate ? segment.length : 0);
  const endOpacity = useSharedValue(animate ? 0 : targetOpacity);
  const drawOpacity = useSharedValue(animate ? 1 : 0);

  useEffect(() => {
    if (!animate) return;
    const drawStart = index * SEGMENT_STAGGER_MS;
    const drawEnd = drawStart + SEGMENT_DRAW_MS;
    dashOffset.value = withDelay(drawStart, withTiming(0, { duration: SEGMENT_DRAW_MS }));
    // Crossfade begins slightly before the draw finishes so the target
    // style (dashed for unreached, solid for reached) picks up as the
    // draw layer bows out — no visible pop at the handoff.
    const crossfadeAt = Math.max(0, drawEnd - 40);
    endOpacity.value = withDelay(
      crossfadeAt,
      withTiming(targetOpacity, { duration: CROSSFADE_MS }),
    );
    drawOpacity.value = withDelay(crossfadeAt, withTiming(0, { duration: CROSSFADE_MS }));
    // Deliberately not depending on targetOpacity — that's handled by
    // the second effect below so a mark-reached tap after entry
    // transitions smoothly without re-triggering the whole draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, index]);

  // Post-entry transitions when reachedness flips (user marks or un-
  // marks a waypoint). Smooths the opacity change; the dasharray flip
  // (dashed ↔ solid) still lands on the next render, which reads as a
  // considered settle rather than a jump because opacity is animating.
  useEffect(() => {
    endOpacity.value = withTiming(targetOpacity, { duration: CROSSFADE_MS });
    // Intentionally only reacts to targetOpacity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetOpacity]);

  const drawAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
    opacity: drawOpacity.value,
  }));
  const endAnimatedProps = useAnimatedProps(() => ({
    opacity: endOpacity.value,
  }));

  return (
    <>
      {/* Target style — dashed for unreached, solid for reached. */}
      <AnimatedPath
        d={segment.d}
        stroke={colors.sea[600]}
        strokeWidth={isReached ? 2.6 : 2.25}
        {...(isReached ? {} : { strokeDasharray: '7 6' })}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animatedProps={endAnimatedProps}
      />
      {/* Draw layer — solid stroke with a [length, length] dash pattern
          so `strokeDashoffset` reveals the whole segment as one growing
          line rather than a shifting dashed pattern. Fades out as the
          target style fades in. */}
      <AnimatedPath
        d={segment.d}
        stroke={colors.sea[600]}
        strokeWidth={2.25}
        strokeDasharray={`${segment.length.toFixed(2)}, ${segment.length.toFixed(2)}`}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animatedProps={drawAnimatedProps}
      />
    </>
  );
}

function AnimatedMark({
  cx,
  cy,
  segmentIndex,
  isReached,
  animate,
}: {
  cx: number;
  cy: number;
  segmentIndex: number;
  isReached: boolean;
  animate: boolean;
}) {
  const opacity = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    // Marker fades in as its incoming segment finishes drawing — a
    // small overlap so the line and marker land as one beat.
    const appearAt = Math.max(
      0,
      segmentIndex * SEGMENT_STAGGER_MS + SEGMENT_DRAW_MS - MARKER_APPEAR_LEAD_MS,
    );
    opacity.value = withDelay(appearAt, withTiming(1, { duration: MARKER_APPEAR_MS }));
  }, [animate, segmentIndex, opacity]);

  const animatedProps = useAnimatedProps(() => ({ opacity: opacity.value }));

  return (
    <AnimatedG animatedProps={animatedProps}>
      {isReached ? (
        <>
          {/* Filled sun-gold disc with a small sand pip — reads as
              "arrived at", matches the destination star's inner-disc
              trick. */}
          <Circle cx={cx} cy={cy} r={WAYPOINT_OUTER} fill={colors.sun[500]} />
          <Circle cx={cx} cy={cy} r={WAYPOINT_CENTRE * 1.1} fill={colors.sand[100]} />
        </>
      ) : (
        <>
          {/* Sea-glass chart ring — the open mark for a waypoint still
              ahead. */}
          <Circle cx={cx} cy={cy} r={WAYPOINT_OUTER} fill={colors.sea[600]} />
          <Circle cx={cx} cy={cy} r={WAYPOINT_INNER} fill={colors.sand[100]} />
          <Circle cx={cx} cy={cy} r={WAYPOINT_CENTRE} fill={colors.sea[600]} />
        </>
      )}
    </AnimatedG>
  );
}

function AnimatedDestination({
  cx,
  cy,
  segmentIndex,
  animate,
}: {
  cx: number;
  cy: number;
  segmentIndex: number;
  animate: boolean;
}) {
  const opacity = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    // Destination arrives after the last segment finishes drawing —
    // slight overlap so the star lands as the line touches it, not
    // after a beat of silence.
    const appearAt = Math.max(
      0,
      segmentIndex * SEGMENT_STAGGER_MS + SEGMENT_DRAW_MS - DESTINATION_APPEAR_LEAD_MS,
    );
    opacity.value = withDelay(appearAt, withTiming(1, { duration: DESTINATION_APPEAR_MS }));
  }, [animate, segmentIndex, opacity]);

  const animatedProps = useAnimatedProps(() => ({ opacity: opacity.value }));

  return (
    <AnimatedG animatedProps={animatedProps}>
      <Polygon points={compassRosePoints(cx, cy, DESTINATION_STAR_RADIUS)} fill={colors.sun[500]} />
      <Circle cx={cx} cy={cy} r={DESTINATION_CENTRE_RADIUS} fill={colors.sand[100]} />
      <Circle cx={cx} cy={cy} r={DESTINATION_CENTRE_RADIUS * 0.45} fill={colors.sun[500]} />
    </AnimatedG>
  );
}

function CompassRoseOrnament({ cx, cy, radius }: { cx: number; cy: number; radius: number }) {
  // Anatomy — matches the composition of a classic chart's compass card:
  // - Outer graduated ring with 36 fine degree ticks (every 10°) and
  //   12 heavier major ticks (every 30°). Reads as measurement.
  // - Inner ring bounds the wind-point pattern inside.
  // - 4 long cardinal wind points (N/E/S/W) — diamond-shape spikes
  //   from centre out toward the inner ring.
  // - 4 shorter intercardinal wind points (NE/SE/SW/NW) between them.
  // - A small centre disc where all the spikes meet.
  // All sea-glass — no gold accent — so the rose reads as a quiet
  // backdrop and never competes with the sun-gold destination star
  // that sits above it (§11.2: gold is the one hero accent per screen).
  const outer = radius;
  const inner = radius * 0.68;

  // Degree ticks around the outer ring.
  const fineTickInner = radius * 0.92;
  const fineTickOuter = radius * 0.99;
  const majorTickInner = radius * 0.86;
  const majorTickOuter = radius * 1.02;
  const ticks = [] as {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    isMajor: boolean;
  }[];
  for (let deg = 0; deg < 360; deg += 10) {
    const angle = (deg * Math.PI) / 180 - Math.PI / 2;
    const isMajor = deg % 30 === 0;
    const t1 = isMajor ? majorTickInner : fineTickInner;
    const t2 = isMajor ? majorTickOuter : fineTickOuter;
    ticks.push({
      x1: cx + t1 * Math.cos(angle),
      y1: cy + t1 * Math.sin(angle),
      x2: cx + t2 * Math.cos(angle),
      y2: cy + t2 * Math.sin(angle),
      isMajor,
    });
  }

  // A wind-point diamond: tip at outer distance from centre, two
  // shoulders half-way along the axis, meeting back at the centre.
  const windPointPath = (angle: number, outerR: number, midR: number, halfW: number): string => {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    // Perpendicular to (cosA, sinA) is (-sinA, cosA).
    const perpX = -sinA;
    const perpY = cosA;
    const tipX = cx + outerR * cosA;
    const tipY = cy + outerR * sinA;
    const midLX = cx + midR * cosA + halfW * perpX;
    const midLY = cy + midR * sinA + halfW * perpY;
    const midRX = cx + midR * cosA - halfW * perpX;
    const midRY = cy + midR * sinA - halfW * perpY;
    return [
      `${tipX.toFixed(2)},${tipY.toFixed(2)}`,
      `${midLX.toFixed(2)},${midLY.toFixed(2)}`,
      `${cx.toFixed(2)},${cy.toFixed(2)}`,
      `${midRX.toFixed(2)},${midRY.toFixed(2)}`,
    ].join(' ');
  };

  const cardinalOuterR = radius * 0.62;
  const cardinalMidR = radius * 0.24;
  const cardinalHalfW = radius * 0.1;
  const intercardinalOuterR = radius * 0.44;
  const intercardinalMidR = radius * 0.18;
  const intercardinalHalfW = radius * 0.07;

  // Cardinal (N/E/S/W) angles — N is straight up (−π/2 in screen coords).
  const cardinalAngles = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 - Math.PI / 2);
  // Intercardinal (NE/SE/SW/NW) angles — offset 45° from cardinals.
  const intercardinalAngles = [0, 1, 2, 3].map(
    (i) => (i * Math.PI) / 2 + Math.PI / 4 - Math.PI / 2,
  );

  return (
    <G opacity={ORNAMENT_OPACITY}>
      {/* Rings. */}
      <Circle cx={cx} cy={cy} r={outer} stroke={colors.sea[600]} strokeWidth={1.2} fill="none" />
      <Circle cx={cx} cy={cy} r={inner} stroke={colors.sea[600]} strokeWidth={0.8} fill="none" />

      {/* Degree ticks. */}
      {ticks.map((t, i) => (
        <Line
          key={i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={colors.sea[600]}
          strokeWidth={t.isMajor ? 1.1 : 0.55}
          strokeLinecap="round"
        />
      ))}

      {/* Intercardinal wind points — drawn first so cardinals sit on top
          at the shared centre. */}
      {intercardinalAngles.map((a, i) => (
        <Polygon
          key={`inter-${i}`}
          points={windPointPath(a, intercardinalOuterR, intercardinalMidR, intercardinalHalfW)}
          fill={colors.sea[600]}
          fillOpacity={0.55}
        />
      ))}

      {/* Cardinal wind points — all sea-glass so the rose stays a
          uniform, quiet backdrop rather than pulling the eye. */}
      {cardinalAngles.map((a, i) => (
        <Polygon
          key={`card-${i}`}
          points={windPointPath(a, cardinalOuterR, cardinalMidR, cardinalHalfW)}
          fill={colors.sea[600]}
        />
      ))}

      {/* Centre disc. */}
      <Circle cx={cx} cy={cy} r={radius * 0.06} fill={colors.sea[600]} />
    </G>
  );
}

const styles = StyleSheet.create({
  startLabel: {
    position: 'absolute',
    color: colors.ink[500],
    fontFamily: typography.caption.family,
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    letterSpacing: typography.caption.letterSpacing,
    textTransform: typography.caption.textTransform,
    textAlign: 'center',
  },
  waypointLabel: {
    position: 'absolute',
    color: colors.ink[900],
    fontFamily: typography.body.family,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
  },
  destinationLabel: {
    position: 'absolute',
    color: colors.ink[900],
    fontFamily: typography.display.family,
    fontSize: typography.display.fontSize,
    lineHeight: typography.display.lineHeight,
    textAlign: 'center',
    // Cap the destination label to a comfortable vertical slot so a
    // long North Star can shrink to fit without pushing off the chart.
    maxHeight: typography.display.lineHeight * 3,
  },
  tapTarget: {
    position: 'absolute',
  },
  tapTargetPressed: {
    // Faint sea-glass wash on press so the tap registers visually
    // without altering the underlying glyph's colour.
    backgroundColor: colors.sea[100],
    opacity: 0.5,
  },
});
