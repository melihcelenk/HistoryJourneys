import type { LonLat } from './MapView';
import { isSamePlace } from './samePlace';

/** The line of one step of a journey, from a stop to the next. */
export interface JourneyLeg {
  points: LonLat[];
  /** The mark in the middle that shows the direction, in degrees clockwise from east; null on a step too short for it. */
  arrow: { position: LonLat; angle: number } | null;
  reached: boolean;
}

/** How far the middle of a leg stands off the straight line, as a part of its length. */
const BOW = 0.08;
/** A leg travelled again in the same direction stands off by this much more each time. */
const REPEATED_BOW = 0.6;
/** Straight pieces a curve is drawn with; even, so that one of the points is its middle. */
const CURVE_PIECES = 24;
/** A leg shorter than this part of the whole journey has no arrow: there is no room for one. */
const MIN_ARROW_PART = 0.08;

const DEGREES = 180 / Math.PI;

/** A point on the flat map; both axes in degrees of longitude, y to the north. */
interface FlatPoint {
  x: number;
  y: number;
}

// Both renderers draw in Mercator: a curve worked out there has the same shape on either map.
const toFlat = ([lon, lat]: LonLat): FlatPoint => ({ x: lon, y: Math.log(Math.tan(Math.PI / 4 + lat / DEGREES / 2)) * DEGREES });
const toLonLat = ({ x, y }: FlatPoint): LonLat => [x, (2 * Math.atan(Math.exp(y / DEGREES)) - Math.PI / 2) * DEGREES];

/**
 * A curve that bows to the left of the direction of travel. The way back then runs on the other side of the way
 * there, instead of on top of it.
 */
function curve(from: LonLat, to: LonLat, bow: number): LonLat[] {
  const a = toFlat(from);
  const b = toFlat(to);
  // The middle of a quadratic curve stands off half as far as its control point.
  const control = { x: (a.x + b.x) / 2 - (b.y - a.y) * bow * 2, y: (a.y + b.y) / 2 + (b.x - a.x) * bow * 2 };
  const between = Array.from({ length: CURVE_PIECES - 1 }, (_, index) => {
    const t = (index + 1) / CURVE_PIECES;
    const along = (p: number, q: number, r: number): number => (1 - t) ** 2 * p + 2 * t * (1 - t) * q + t ** 2 * r;
    return toLonLat({ x: along(a.x, control.x, b.x), y: along(a.y, control.y, b.y) });
  });
  return [from, ...between, to];
}

/** The curves through the stops, one for each step. */
function curves(stops: LonLat[]): LonLat[][] {
  return stops.slice(1).map((to, index) => {
    const from = stops[index] as LonLat;
    const isRepeat = (start: LonLat, step: number): boolean => isSamePlace(start, from) && isSamePlace(stops[step + 1] as LonLat, to);
    const earlier = stops.slice(0, index).filter(isRepeat).length;
    return curve(from, to, BOW * (1 + REPEATED_BOW * earlier));
  });
}

/** The middle of a curve and the direction there, which for such a curve is that of its straight line. */
function arrowOf(points: LonLat[]): JourneyLeg['arrow'] {
  const a = toFlat(points[0] as LonLat);
  const b = toFlat(points.at(-1) as LonLat);
  return { position: points[CURVE_PIECES / 2] as LonLat, angle: Math.atan2(a.y - b.y, b.x - a.x) * DEGREES };
}

/** The diagonal of the area the points take up on the flat map. */
function extentOf(points: LonLat[]): number {
  const flat = points.map(toFlat);
  const span = (values: number[]): number => Math.max(...values) - Math.min(...values);
  return Math.hypot(span(flat.map((point) => point.x)), span(flat.map((point) => point.y)));
}

/**
 * The legs of the open journey. `ahead` begins at the last reached stop when there is one, as the scene gives it, so
 * the two parts make one journey.
 */
export function journeyLegs(reached: LonLat[], ahead: LonLat[]): JourneyLeg[] {
  const stops = reached.length > 0 ? [...reached, ...ahead.slice(1)] : ahead;
  const shortest = extentOf(stops) * MIN_ARROW_PART;
  return curves(stops).map((points, index) => ({
    points,
    arrow: extentOf([points[0] as LonLat, points.at(-1) as LonLat]) > shortest ? arrowOf(points) : null,
    reached: index < reached.length - 1,
  }));
}

/** The trail of a figure in the overview as one line, curved like a journey. */
export function curvedTrail(stops: LonLat[]): LonLat[] {
  return curves(stops).flatMap((points, index) => (index === 0 ? points : points.slice(1)));
}
