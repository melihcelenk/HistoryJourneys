import { EYE, FACE_CENTRE_X, HEAD_SCALE } from './headMetrics';
import type { Vec3 } from './hairShape';

/**
 * Measurements of the head of the avatar (public/models/avatar/figure.glb), in metres in its own frame (x to the
 * figure's left, y up, z out of the face), and how they are brought to the frame of the head scan. The turban, the
 * collar and the lower jaw were made for the scan; through these the avatar has them too.
 */

/** The eyes as they are painted on the skin; both are the same distance from the middle of the face. */
export const AVATAR_EYE = {
  offsetX: 0.031,
  y: 1.7328,
  /** Inner and outer corner, as distances from the middle of the face. */
  inner: 0.017,
  outer: 0.0452,
  /** How far the lids stand open above and below the line between the corners. */
  up: 0.0046,
  down: 0.0042,
} as const;

/** The middle of the skull from front to back; it comes to stand on the axis of the scan, under the turban. */
const SKULL_MIDDLE_Z = -0.02;

/** Units of the scan in one metre: the avatar keeps its own size. */
const UNITS = 1 / HEAD_SCALE;

/** The origin of the avatar (between its feet) in the frame of the scan. */
export const AVATAR_IN_SCAN: Vec3 = [FACE_CENTRE_X, EYE.y - AVATAR_EYE.y * UNITS, -SKULL_MIDDLE_Z * UNITS];

/** The point the head turns about, in the frame of the avatar: the top of the spine. */
export const NECK_PIVOT: Vec3 = [0, 1.57, -0.045];
/** The neck turns with the head at its top and stays in the collar at its foot; between them it twists. */
const NECK = { still: 1.505, turning: 1.61 } as const;
/** The beard hangs in front of the neck and belongs to the head all the way down. */
const BEARD = { behind: 0.01, before: 0.035, below: 1.55, above: 1.575 } as const;

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How far a point of the avatar's skin turns with the head: 1 on the head, 0 on the chest. */
export function turnWeight([, y, z]: Vec3): number {
  const beard = smooth(BEARD.behind, BEARD.before, z) * smooth(BEARD.below, BEARD.above, y);
  return Math.max(smooth(NECK.still, NECK.turning, y), beard);
}

/** Where a point of the avatar stands in the frame of the scan: the same size and shape, eyes at the height of its eyes. */
export function placeAvatar([x, y, z]: Vec3): Vec3 {
  const [originX, originY, originZ] = AVATAR_IN_SCAN;
  return [originX + x * UNITS, originY + y * UNITS, originZ + z * UNITS];
}

/** Heights of the same landmark on the avatar (m) and on the scan (its units), from the bottom up. */
const HEIGHTS: readonly (readonly [number, number])[] = [
  [1.535, -1.8],
  // Under the chin.
  [1.588, -0.8],
  // Where the lips meet.
  [1.6615, 0.475],
  // The base of the nose.
  [1.681, 0.95],
  // The eyes, the brows, the crown.
  [AVATAR_EYE.y, EYE.y],
  [1.749, 2],
  [1.856, 3.9],
];

/** The front of the ear and the lips, from back to front, on both heads. */
const DEPTH = { ear: 0.002, earOnScan: 0.5, lips: 0.0915, lipsOnScan: 2.2 } as const;

function heightOnScan(y: number): number {
  const above = HEIGHTS.findIndex(([height]) => y <= height);
  const upper = Math.max(1, above === -1 ? HEIGHTS.length - 1 : above);
  const [y0, scan0] = HEIGHTS[upper - 1] as readonly [number, number];
  const [y1, scan1] = HEIGHTS[upper] as readonly [number, number];
  return scan0 + ((y - y0) / (y1 - y0)) * (scan1 - scan0);
}

/**
 * The place on the scanned face that corresponds to a point of the avatar's: lips to lips, chin to chin, ear to ear.
 * Which points move with the jaw is known by the places of the scan.
 */
export function samePlaceOnScan([x, y, z]: Vec3): Vec3 {
  const depth = (z - DEPTH.ear) / (DEPTH.lips - DEPTH.ear);
  return [FACE_CENTRE_X + x * UNITS, heightOnScan(y), DEPTH.earOnScan + depth * (DEPTH.lipsOnScan - DEPTH.earOnScan)];
}

/** How far the painted eyes can look aside and up or down, in the units of the scan. */
export const GAZE_REACH = { side: 0.13, height: 0.035 } as const;
/** The angle at which an eye has turned as far as it can, in radians. */
const GAZE_FULL = 0.45;

/** Where the irises move, in the units of the scan, to look at a point given in the frame of the scan. */
export function gazeTowards([x, y, z]: Vec3): readonly [number, number] {
  const aside = Math.atan2(x - FACE_CENTRE_X, Math.max(z, 0.001));
  const up = Math.atan2(y - EYE.y, Math.hypot(x - FACE_CENTRE_X, Math.max(z, 0.001)));
  const share = (angle: number): number => Math.sin((Math.min(1, Math.max(-1, angle / GAZE_FULL)) * Math.PI) / 2);
  return [share(aside) * GAZE_REACH.side, share(up) * GAZE_REACH.height];
}
