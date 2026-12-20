import { describe, expect, it } from 'vitest';
import { alwaysCovered, boundsBeyondPanels, MAPLIBRE_TILE_SIZE } from '../../src/map/boundsBeyondPanels';
import type { Insets } from '../../src/map/MapView';

const REGION = { west: -14, south: 8, east: 125, north: 62 };
const INSETS: Insets = { top: 120, right: 140, bottom: 170, left: 470 };

/** Web Mercator x of a longitude in screen pixels at a zoom. */
function pixelX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * MAPLIBRE_TILE_SIZE * 2 ** zoom;
}

/** Web Mercator y of a latitude in screen pixels at a zoom. */
function pixelY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * MAPLIBRE_TILE_SIZE * 2 ** zoom;
}

describe('a region near the date line', () => {
  it('never reaches past the end of the world, where the map has nothing to draw (reported 2026-12-20)', () => {
    const [[west]] = boundsBeyondPanels({ west: -168.5, south: 3, east: 125, north: 67 }, { top: 0, right: 0, bottom: 0, left: 470 }, 3);
    expect(west).toBeCloseTo(-180, 3);
    // MapLibre takes exactly -180 for the other end of the world (+180) and throws the camera to the far west.
    expect(west).toBeGreaterThan(-180);
  });
});

describe('the plain map may move its edge under the panels', () => {
  it.each([3, 4.5, 6])('reaches past each edge by exactly the panel covering that side, at zoom %s', (zoom) => {
    const [[west, south], [east, north]] = boundsBeyondPanels(REGION, INSETS, zoom);
    expect(pixelX(REGION.west, zoom) - pixelX(west, zoom)).toBeCloseTo(INSETS.left, 6);
    expect(pixelX(east, zoom) - pixelX(REGION.east, zoom)).toBeCloseTo(INSETS.right, 6);
    expect(pixelY(north, zoom) - pixelY(REGION.north, zoom)).toBeCloseTo(-INSETS.top, 6);
    expect(pixelY(south, zoom) - pixelY(REGION.south, zoom)).toBeCloseTo(INSETS.bottom, 6);
  });

  it('counts only the card as always covering the map', () => {
    expect(alwaysCovered(INSETS)).toEqual({ top: 0, right: 0, bottom: 0, left: INSETS.left });
  });

  it('is the region itself when nothing covers the map', () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    expect(boundsBeyondPanels(REGION, none, 4)).toEqual([
      [REGION.west, REGION.south],
      [REGION.east, REGION.north],
    ]);
  });
});
