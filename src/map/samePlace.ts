import type { LonLat } from './MapView';

/**
 * Places closer than this, in degrees, are one place on the map: two buildings of a city stay on top of each other
 * even when the map is zoomed in as far as it goes.
 */
const SAME_PLACE_DEGREES = 0.1;

export function isSamePlace(a: LonLat, b: LonLat): boolean {
  return Math.abs(a[0] - b[0]) < SAME_PLACE_DEGREES && Math.abs(a[1] - b[1]) < SAME_PLACE_DEGREES;
}
