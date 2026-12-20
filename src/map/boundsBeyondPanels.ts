import type { Insets } from './MapView';

/** MapLibre lays the world out in tiles of this many pixels at zoom 0. */
export const MAPLIBRE_TILE_SIZE = 512;

interface Region {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * The part of the insets that a panel always covers: only the card on the left. The other insets keep framing clear of
 * the bar, the chronicle and the mini map, but those leave map showing around them, so the map's edge must not slide
 * under them (the end of the map would show). Both renderers let the map's edge reach only this far.
 */
export function alwaysCovered(insets: Insets): Insets {
  return { top: 0, right: 0, bottom: 0, left: insets.left };
}

/**
 * The western end of the world; past it the plain map draws nothing, not even the sea. It stays just inside -180:
 * MapLibre wraps a bound of exactly -180 to +180 and would then move the camera to the far west.
 */
const WORLD_WEST = -180 + 1e-6;

/** [[west, south], [east, north]] in degrees, as MapLibre's maxBounds takes them. */
export type LonLatBounds = [[number, number], [number, number]];

const toMercatorX = (lon: number): number => (lon + 180) / 360;
const fromMercatorX = (x: number): number => x * 360 - 180;
const toMercatorY = (lat: number): number => {
  const rad = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
};
const fromMercatorY = (y: number): number => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/**
 * The bounds the plain map may show at a zoom: the region, reaching past each edge by as many screen pixels as the
 * panel covering that side. The edge of the region can then slide under a panel, so a place near it can be brought out
 * beside the panel, while the part of the view no panel covers never shows past the region.
 */
export function boundsBeyondPanels(region: Region, insets: Insets, zoom: number): LonLatBounds {
  const worldPixels = MAPLIBRE_TILE_SIZE * 2 ** zoom;
  return [
    [
      Math.max(fromMercatorX(toMercatorX(region.west) - insets.left / worldPixels), WORLD_WEST),
      fromMercatorY(toMercatorY(region.south) + insets.bottom / worldPixels),
    ],
    [
      fromMercatorX(toMercatorX(region.east) + insets.right / worldPixels),
      fromMercatorY(toMercatorY(region.north) - insets.top / worldPixels),
    ],
  ];
}
