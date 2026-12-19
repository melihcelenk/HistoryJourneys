import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildDatabase } from '../../src/data/buildDatabase';
import { validateContent } from '../../src/data/contentValidation';
import { SqliteContentRepository } from '../../src/data/SqliteContentRepository';
import { findRoutes } from '../../src/domain/routeEngine';
import type { World } from '../../src/domain/types';
import { MAP_REGION } from '../../src/map/mapRegion';
import { loadContent } from '../../scripts/loadContent';
import { BUILT_AT } from './fixtures';

/** The thinkers and scientists asked for on 2026-12-19, each group in the order they were born. */
const GROUPS: Record<string, string[]> = {
  'islam-dusuncesi': ['ibn-sina', 'gazzali', 'ibn-rusd'],
  'ronesans-ve-bilim-devrimi': ['erasmus', 'machiavelli', 'kopernik', 'galileo'],
};
const THINKERS = Object.values(GROUPS).flat();

describe('the thinkers and scientists in the real content', () => {
  const content = loadContent(join(process.cwd(), 'content'));
  const figureOf = (slug: string) => content.seed.figures.find((candidate) => candidate.slug === slug)!;
  let world: World;

  beforeAll(async () => {
    const repository = new SqliteContentRepository(buildDatabase(await initSqlJs(), content.seed, BUILT_AT));
    try {
      world = await repository.loadWorld();
    } finally {
      repository.close();
    }
  });

  it('leaves the content valid', () => {
    expect(content.errors).toEqual([]);
    expect(validateContent(content.seed)).toEqual([]);
  });

  it('has each group in a line of its own, in the order they were born', () => {
    for (const [slug, members] of Object.entries(GROUPS)) {
      expect(content.seed.lines.find((line) => line.slug === slug)?.members, slug).toEqual(members);
      const births = members.map((member) => figureOf(member).birth.year);
      expect(births, slug).toEqual([...births].sort((a, b) => a - b));
    }
  });

  it('keeps every stop within the life of the figure, on the map and in the registry of shared places', () => {
    const registry = readFileSync(join(process.cwd(), 'content', 'places-registry.md'), 'utf8');
    for (const slug of THINKERS) {
      const figure = figureOf(slug);
      for (const stop of figure.journey) {
        const where = `${slug} ${stop.place.slug}`;
        expect(stop.from, where).toBeGreaterThanOrEqual(figure.birth.year);
        expect(stop.to, where).toBeLessThanOrEqual(figure.death.year);
        expect(stop.place.lon, where).toBeGreaterThan(MAP_REGION.west);
        expect(stop.place.lon, where).toBeLessThan(MAP_REGION.east);
        expect(stop.place.lat, where).toBeGreaterThan(MAP_REGION.south);
        expect(stop.place.lat, where).toBeLessThan(MAP_REGION.north);
        expect(registry, where).toContain(`| ${stop.place.slug} |`);
      }
    }
  });

  it('joins the Tahâfüt debate and the Copernican line', () => {
    const has = (from: string, type: string, to: string) => figureOf(from).relations.some((relation) => relation.to === to && relation.type === type);
    expect(has('gazzali', 'opposed', 'ibn-sina')).toBe(true);
    expect(has('ibn-rusd', 'opposed', 'gazzali')).toBe(true);
    expect(has('kopernik', 'influenced', 'galileo')).toBe(true);
    expect(has('aristoteles', 'influenced', 'ibn-rusd')).toBe(true);
  });

  it('can travel from Aristotle to the Islamic thinkers and on to the Ottomans, and from Pythagoras to Galileo', () => {
    const journeys: [string, string][] = [
      ['aristoteles', 'ibn-sina'],
      ['ibn-sina', 'ibn-rusd'],
      ['gazzali', 'mehmed-ii'],
      ['pisagor', 'galileo'],
      ['seneca', 'erasmus'],
      ['kopernik', 'ibrahim-muteferrika'],
    ];
    for (const [from, to] of journeys) {
      expect(findRoutes(world, from, to).length, `${from} -> ${to}`).toBeGreaterThan(0);
      expect(findRoutes(world, to, from).length, `${to} -> ${from}`).toBeGreaterThan(0);
    }
  });
});
