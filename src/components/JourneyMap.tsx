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

// Decorative chart compass rose in the bottom-left corner — the kind
// of ornament a real nautical chart carries in an empty quadrant.
// Distinct from the destination star (which is a hero mark): this
// reads as a compass card (concentric rings + graduated ticks), not
// a filled star. Sized modestly and at low opacity so it never
// competes with the route or the destination for the eye's first read
// (§11.2, §11.7). Placed on the bottom-left because the START label
// occupies the bottom-centre and waypoint labels never anchor that
// low-left corner for typical waypoint counts.
const ORNAMENT_RADIUS = 26;
const ORNAMENT_MARGIN = 20;
const ORNAMENT_OPACITY = 0.22;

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

// Catmull-Rom smoothing through arbitrary points — gives the route its
// winding, hand-plotted feel without any random noise (which would make
// re-renders jitter). Same points → same curve, every time.
const smoothPathThrough = (points: readonly Point[]): string => {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  const tension = 0.5;
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i += 1) {
    const p0 = points[i - 2] ?? points[i - 1]!;
    const p1 = points[i - 1]!;
    const p2 = points[i]!;
    const p3 = points[i + 1] ?? points[i]!;
    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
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
}: Props) {
  const {
    start,
    waypoints: waypointPoints,
    destination,
  } = layoutPoints(width, height, waypoints.length);
  const allRoutePoints: Point[] = [start, ...waypointPoints, destination];
  const routeD = smoothPathThrough(allRoutePoints);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect width={width} height={height} fill={colors.sand[100]} />

        {/* The route: dashed sea-glass line, round-capped so the dashes
            read as considered stitches rather than clipped rectangles. */}
        <Path
          d={routeD}
          stroke={colors.sea[600]}
          strokeWidth={2.25}
          strokeDasharray="7 6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.7}
        />

        {/* Start: humble dot. */}
        <Circle cx={start.x} cy={start.y} r={START_RADIUS} fill={colors.ink[500]} />

        {/* Chart compass rose ornament — decorative, watermark opacity. */}
        <CompassRoseOrnament
          cx={ORNAMENT_MARGIN + ORNAMENT_RADIUS}
          cy={height - ORNAMENT_MARGIN - ORNAMENT_RADIUS}
          radius={ORNAMENT_RADIUS}
        />

        {/* Waypoint marks: chart coordinate rings, not clip-art pins. */}
        {waypointPoints.map((p, i) => (
          <WaypointMark key={waypoints[i]!.id} cx={p.x} cy={p.y} />
        ))}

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

function CompassRoseOrnament({ cx, cy, radius }: { cx: number; cy: number; radius: number }) {
  // Concentric rings + 16 tick marks. Cardinals (N/E/S/W, i%4===0) get
  // a longer tick that extends past the outer ring; intercardinals sit
  // inside the ring. This is the read that says "compass card" without
  // needing letters.
  const outer = radius;
  const inner = radius * 0.72;
  const intercardinalOuter = radius * 0.95;
  const cardinalOuter = radius * 1.12;
  const cardinalInner = radius * 0.85;
  const ticks = [] as { x1: number; y1: number; x2: number; y2: number; isCardinal: boolean }[];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i * Math.PI * 2) / 16 - Math.PI / 2;
    const isCardinal = i % 4 === 0;
    const t1 = isCardinal ? cardinalInner : inner;
    const t2 = isCardinal ? cardinalOuter : intercardinalOuter;
    ticks.push({
      x1: cx + t1 * Math.cos(angle),
      y1: cy + t1 * Math.sin(angle),
      x2: cx + t2 * Math.cos(angle),
      y2: cy + t2 * Math.sin(angle),
      isCardinal,
    });
  }
  return (
    <G opacity={ORNAMENT_OPACITY}>
      <Circle cx={cx} cy={cy} r={outer} stroke={colors.sea[600]} strokeWidth={0.9} fill="none" />
      <Circle cx={cx} cy={cy} r={inner} stroke={colors.sea[600]} strokeWidth={0.6} fill="none" />
      {ticks.map((t, i) => (
        <Line
          key={i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={colors.sea[600]}
          strokeWidth={t.isCardinal ? 1.2 : 0.6}
          strokeLinecap="round"
        />
      ))}
      <Circle cx={cx} cy={cy} r={1.6} fill={colors.sea[600]} />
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
