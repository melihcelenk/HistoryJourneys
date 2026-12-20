import type { Insets } from './MapView';

/** A point of the flat world a renderer draws, in its own unit. */
interface WorldPoint {
  x: number;
  y: number;
}

/** Where a camera looks: the world point at the centre of the view, and screen pixels per world unit. */
export interface Framing {
  x: number;
  y: number;
  scale: number;
}

/** The view a set of points is framed in. */
export interface FramedView {
  width: number;
  height: number;
  /** The parts of the view covered by panels. */
  insets: Insets;
  minScale: number;
  maxScale: number;
}

/** Room kept between the framed points and the edge of the free area. */
const FRAME_MARGIN_PX = 70;
/** Extra room at the sides of the figure when a journey does not fit: its plate is wide, and the mini map is near the edge. */
const FOCUS_ROOM_PX = 120;

/**
 * The centre along one axis: that of the points when they fit in the free length. When they do not, it moves no
 * further than it takes to keep the focus, and some room beside it, in the free length.
 */
function centreAlong(from: number, to: number, focus: number | undefined, free: number, room: number): number {
  const centre = (from + to) / 2;
  if (focus === undefined || to - from <= free) return centre;
  const reach = Math.max(free / 2 - room, 0);
  return Math.min(Math.max(centre, focus - reach), focus + reach);
}

/**
 * The camera that shows all points inside the part of the view no panel covers. Both renderers frame by this rule.
 * Points too far apart for the smallest scale cannot all be shown; then the focus, the place where the figure is,
 * stays in sight with as much of the rest as fits.
 */
export function framePoints(points: WorldPoint[], focus: WorldPoint | null, view: FramedView): Framing | null {
  if (points.length === 0) return null;
  const { insets } = view;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const freeWidth = Math.max(view.width - insets.left - insets.right - 2 * FRAME_MARGIN_PX, 1);
  const freeHeight = Math.max(view.height - insets.top - insets.bottom - 2 * FRAME_MARGIN_PX, 1);
  // A single point has no extent: the division gives Infinity and the largest scale applies.
  const fit = Math.min(freeWidth / (right - left), freeHeight / (bottom - top));
  const scale = Math.min(Math.max(fit, view.minScale), view.maxScale);
  // The free area is not centred in the view; its centre is this far from the centre of the view.
  const offsetX = (insets.left - insets.right) / 2;
  const offsetY = (insets.top - insets.bottom) / 2;
  return {
    scale,
    x: centreAlong(left, right, focus?.x, freeWidth / scale, FOCUS_ROOM_PX / scale) - offsetX / scale,
    y: centreAlong(top, bottom, focus?.y, freeHeight / scale, 0) - offsetY / scale,
  };
}
