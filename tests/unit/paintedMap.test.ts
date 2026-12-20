import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_REGION } from '../../src/map/mapRegion';
import { PAINTED_MAP_WIDTH, RegionProjection } from '../../src/map/pixi/projection';
import { MAX_TILE_SIZE, tileColumns } from '../../src/map/pixi/terrainTiles';

/** Detail the zoom limits and line widths of the painted map are tuned for. */
const TUNED_PIXELS_PER_DEGREE = 27;

describe('the region of the map', () => {
  it('ends in the sea in the west: no coast is cut off there (reported 2026-12-20)', () => {
    const land = JSON.parse(readFileSync('public/geo/land.json', 'utf8')) as GeoJSON.Feature<GeoJSON.MultiPolygon>;
    const points = land.geometry.coordinates.flat(2);
    const longitudes = points.map(([lon]) => lon ?? 0);
    // No meridian between Siberia and Alaska misses every island: this one cuts the tip of a small Aleutian one.
    const cutLatitudes = points.filter(([lon = 0]) => lon <= MAP_REGION.west).map(([, lat]) => lat ?? 0);
    expect(Math.max(...cutLatitudes) - Math.min(...cutLatitudes)).toBeLessThan(0.5);
    // Cape Prince of Wales, the western end of the American mainland.
    expect(longitudes.some((lon) => lon < -168)).toBe(true);
  });
});

describe('the shapes of the map', () => {
  it.each(['land', 'lakes', 'land-mini'])('%s has closed rings, which the drawing relies on (geoShapes.ts)', (name) => {
    const shape = JSON.parse(readFileSync(`public/geo/${name}.json`, 'utf8')) as GeoJSON.Feature<GeoJSON.MultiPolygon>;
    const open = shape.geometry.coordinates.flat().filter((ring) => ring[0]?.join() !== ring.at(-1)?.join());
    expect(open).toEqual([]);
  });
});

describe('the size of the painted map', () => {
  it('keeps its detail when the region grows, so that the zoom limits still bring the map as close', () => {
    expect(PAINTED_MAP_WIDTH / (MAP_REGION.east - MAP_REGION.west)).toBeCloseTo(TUNED_PIXELS_PER_DEGREE, 1);
  });

  it('is low enough for one row of tiles', () => {
    expect(new RegionProjection(PAINTED_MAP_WIDTH).height).toBeLessThanOrEqual(MAX_TILE_SIZE);
  });
});

describe('the tiles of the painted map', () => {
  it('keeps a map that fits one texture whole', () => {
    expect(tileColumns(MAX_TILE_SIZE)).toEqual([{ x: 0, width: MAX_TILE_SIZE }]);
  });

  it('covers a wider map with textures every phone accepts, overlapping so that no seam shows', () => {
    for (const width of [MAX_TILE_SIZE + 1, PAINTED_MAP_WIDTH, MAX_TILE_SIZE * 3]) {
      const columns = tileColumns(width);
      expect(columns[0]?.x).toBe(0);
      columns.forEach((column, index) => {
        expect(column.width).toBeGreaterThan(0);
        expect(column.width).toBeLessThanOrEqual(MAX_TILE_SIZE);
        const next = columns[index + 1];
        if (next) expect(next.x).toBeLessThan(column.x + column.width);
        else expect(column.x + column.width).toBe(width);
      });
    }
  });
});
