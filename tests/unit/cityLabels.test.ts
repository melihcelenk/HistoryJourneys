import { describe, expect, it } from 'vitest';
import { CITY_LABEL_GAP, spacedCities } from '../../src/map/cityLabels';
import { LANDMARK_CITIES } from '../../src/map/landmarks';
import { buildScene } from '../../src/map/mapScene';
import { MAP_REGION } from '../../src/map/mapRegion';
import type { VisitedPlace } from '../../src/domain/types';

const at = (id: string, rank: number, x: number, y: number) => ({ id, rank, screen: { x, y } });

describe('city labels that do not crowd one another', () => {
  it('keeps the more important of two cities whose labels would touch', () => {
    // Zoomed out, Edirne sits right beside Istanbul: only Istanbul is written.
    const shown = spacedCities([at('edirne', 2, 100 + CITY_LABEL_GAP.x / 2, 95), at('istanbul', 1, 100, 100)]);
    expect([...shown]).toEqual(['istanbul']);
  });

  it('writes both once they are far enough apart on screen', () => {
    const shown = spacedCities([at('istanbul', 1, 100, 100), at('edirne', 2, 100 + CITY_LABEL_GAP.x + 1, 100)]);
    expect(shown).toEqual(new Set(['istanbul', 'edirne']));
  });

  it('does not let a hidden city hide a third one', () => {
    // b is hidden by a; c is close to b but far enough from a, so c is written.
    const shown = spacedCities([
      at('a', 1, 0, 0),
      at('b', 2, CITY_LABEL_GAP.x - 1, 0),
      at('c', 3, 2 * CITY_LABEL_GAP.x - 2, 0),
    ]);
    expect(shown).toEqual(new Set(['a', 'c']));
  });
});

describe('city labels beside the card', () => {
  it('leaves out a label that would be cut by the card on the left', () => {
    const cardRight = 470;
    const shown = spacedCities([at('madrid', 1, cardRight + 10, 300), at('roma', 2, cardRight + 300, 300)], cardRight);
    expect(shown).toEqual(new Set(['roma']));
  });
});

describe('landmark cities', () => {
  it('lie inside the map and are spread over its regions', () => {
    for (const city of LANDMARK_CITIES) {
      expect(city.lon, city.name).toBeGreaterThanOrEqual(MAP_REGION.west);
      expect(city.lon, city.name).toBeLessThanOrEqual(MAP_REGION.east);
      expect(city.lat, city.name).toBeGreaterThanOrEqual(MAP_REGION.south);
      expect(city.lat, city.name).toBeLessThanOrEqual(MAP_REGION.north);
    }
    // Far east, south Asia, central Asia, Iran, Arabia, north Africa, western and northern Europe each have one.
    expect(LANDMARK_CITIES.some((city) => city.lon > 100)).toBe(true);
    expect(LANDMARK_CITIES.some((city) => city.lon > 70 && city.lat < 30)).toBe(true);
    expect(LANDMARK_CITIES.some((city) => city.lon < 0)).toBe(true);
    expect(LANDMARK_CITIES.some((city) => city.lat > 55)).toBe(true);
  });

  it('name the great centres asked for on 2026-12-09, Berlin and St. Petersburg among them', () => {
    const names = LANDMARK_CITIES.map((city) => city.name);
    for (const name of ['Berlin', 'St. Petersburg', 'Moskova', 'Pekin', 'Delhi']) expect(names).toContain(name);
  });

  it('dress the map besides the visited places, after them, without doubling a visited city', () => {
    const istanbul: VisitedPlace = { slug: 'istanbul', nameTr: 'İstanbul', lat: 41.01, lon: 28.97, visits: 9 } as VisitedPlace;
    const scene = buildScene({ places: [istanbul], routeCards: [], activeCard: null, year: 1600, showJourney: false });
    expect(scene.cities[0]?.name).toBe('İstanbul');
    const names = scene.cities.map((city) => city.name);
    expect(names).toContain('Pekin');
    expect(names.filter((name) => name === 'İstanbul')).toHaveLength(1);
    expect(scene.cities.map((city) => city.rank)).toEqual(scene.cities.map((_, index) => index + 1));
  });
});
