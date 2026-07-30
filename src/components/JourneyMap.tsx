import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { colors, typography } from '@/theme/tokens';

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
 * Static composition this session per §10.5's phased scope. No
 * animation, no achievement-reactivity. Seams for both are clean:
 * the component takes typed props and has no internal state, so a
 * later phase can layer route-drawing in via a shared value on the
 * `<Path>` stroke-dashoffset, and waypoint-lit-on-completion via a
 * `completedIds` prop that swaps mark colours.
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

// Decorative chart compass rose — a real, confident chart element,
// the kind an antique nautical chart carries in an empty water area.
// A compass CARD (concentric rings + graduated degree ticks + wind-
// point spikes at cardinals and intercardinals + a gold north point),
// distinct from the destination compass STAR at the top of the map
// (which is the hero navigational mark). Sits centred on the vertical
// route corridor in the lower half of the chart; the route runs
// gracefully over it — a classic chart look ("a plotted course over
// the rose"), never a floating watermark tacked in a corner.
//
// Radius is fixed so the rose reads at a consistent scale on every
// device; positioned relative to the start dot so it always clears
// the bottom of the map and never crops. On very short screens (e.g.
// iPhone SE) it still sits fully composed below the destination label.
const ORNAMENT_RADIUS = 82;
const ORNAMENT_GAP_ABOVE_START = 28;
const ORNAMENT_OPACITY = 0.5;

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
}: Props) {
  const {
    start,
    waypoints: waypointPoints,
    destination,
  } = layoutPoints(width, height, waypoints.length);
  const allRoutePoints: Point[] = [start, ...waypointPoints, destination];
  const segments = segmentsThrough(allRoutePoints);
  // Clamp to a sane range in case the caller passes something odd.
  const clampedReached = Math.max(0, Math.min(reachedCount, waypoints.length));

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect width={width} height={height} fill={colors.sand[100]} />

        {/* Chart compass rose — drawn first so the route can pass over
            it, the way a plotted course crosses the rose on a real
            chart. Centred on the vertical corridor in the lower half. */}
        <CompassRoseOrnament
          cx={width / 2}
          cy={start.y - ORNAMENT_RADIUS - ORNAMENT_GAP_ABOVE_START}
          radius={ORNAMENT_RADIUS}
        />

        {/* Route, drawn as per-segment paths so each segment can carry
            its own reached-vs-ahead styling. Segments before the
            reached front render solid + bright (the water you've
            sailed); the rest render dashed + faded (the water ahead). */}
        {segments.map((seg, i) => {
          const isReached = i < clampedReached;
          return (
            <Path
              key={`seg-${i}`}
              d={seg.d}
              stroke={colors.sea[600]}
              strokeWidth={isReached ? 2.6 : 2.25}
              {...(isReached ? {} : { strokeDasharray: '7 6' })}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity={isReached ? 1 : 0.55}
            />
          );
        })}

        {/* Start: humble dot. */}
        <Circle cx={start.x} cy={start.y} r={START_RADIUS} fill={colors.ink[500]} />

        {/* Waypoint marks — reached (behind you) render as a solid
            gold disc, unreached (ahead) as the sea-glass chart ring. */}
        {waypointPoints.map((p, i) => {
          const isReached = i < clampedReached;
          return isReached ? (
            <ReachedWaypointMark key={waypoints[i]!.id} cx={p.x} cy={p.y} />
          ) : (
            <WaypointMark key={waypoints[i]!.id} cx={p.x} cy={p.y} />
          );
        })}

        {/* Destination compass rose — the hero. */}
        <Polygon
          points={compassRosePoints(destination.x, destination.y, DESTINATION_STAR_RADIUS)}
          fill={colors.sun[500]}
        />
        <Circle
          cx={destination.x}
          cy={destination.y}
          r={DESTINATION_CENTRE_RADIUS}
          fill={colors.sand[100]}
        />
        <Circle
          cx={destination.x}
          cy={destination.y}
          r={DESTINATION_CENTRE_RADIUS * 0.45}
          fill={colors.sun[500]}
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
          <Text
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
            ]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {wp.label}
          </Text>
        );
      })}

      <Text
        style={[
          styles.destinationLabel,
          {
            top: destination.y + DESTINATION_STAR_RADIUS + 20,
            left: PADDING_X,
            width: width - PADDING_X * 2,
          },
        ]}
        numberOfLines={3}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {northStar}
      </Text>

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

function WaypointMark({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <Circle cx={cx} cy={cy} r={WAYPOINT_OUTER} fill={colors.sea[600]} />
      <Circle cx={cx} cy={cy} r={WAYPOINT_INNER} fill={colors.sand[100]} />
      <Circle cx={cx} cy={cy} r={WAYPOINT_CENTRE} fill={colors.sea[600]} />
    </>
  );
}

function ReachedWaypointMark({ cx, cy }: { cx: number; cy: number }) {
  // A filled sun-gold disc with a small sand-coloured pip in the
  // centre so it reads as "arrived at" rather than just "circle" —
  // matches the destination compass rose's inner-disc trick and gives
  // the mark a considered chart feel instead of a flat dot. The pip
  // stays subtle so the primary read is "filled and warm" from a
  // glance.
  return (
    <>
      <Circle cx={cx} cy={cy} r={WAYPOINT_OUTER} fill={colors.sun[500]} />
      <Circle cx={cx} cy={cy} r={WAYPOINT_CENTRE * 1.1} fill={colors.sand[100]} />
    </>
  );
}

function CompassRoseOrnament({ cx, cy, radius }: { cx: number; cy: number; radius: number }) {
  // Anatomy — matches the composition of a classic chart's compass card:
  // - Outer graduated ring with 36 fine degree ticks (every 10°) and
  //   12 heavier major ticks (every 30°). Reads as measurement.
  // - Inner ring bounds the wind-point pattern inside.
  // - 4 long cardinal wind points (N/E/S/W) — diamond-shape spikes
  //   from centre out toward the inner ring. North is `sun.500` so
  //   the whole rose has one warm accent (§11.2), matching the app.
  // - 4 shorter intercardinal wind points (NE/SE/SW/NW) between them.
  // - A small centre disc where all the spikes meet.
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

      {/* Cardinal wind points. North is sun-gold — the one warm accent
          in the rose (§11.2). The others hold sea-glass. */}
      {cardinalAngles.map((a, i) => (
        <Polygon
          key={`card-${i}`}
          points={windPointPath(a, cardinalOuterR, cardinalMidR, cardinalHalfW)}
          fill={i === 0 ? colors.sun[500] : colors.sea[600]}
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
