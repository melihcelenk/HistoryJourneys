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

/** The painters asked for on 2026-12-19, each group in the order they were born. */
const GROUPS: Record<string, string[]> = {
  'ronesans-sanati': ['botticelli', 'leonardo-da-vinci', 'michelangelo'],
  'hollanda-altin-cagi': ['rembrandt'],
  'izlenimcilikten-disavurumculuga': ['monet', 'van-gogh', 'munch'],
  'osmanli-resmi': ['osman-hamdi-bey', 'abdulmecid-efendi'],
  'yirminci-yuzyil-resmi': ['picasso', 'magritte', 'dali', 'kahlo'],
};
const PAINTERS = Object.values(GROUPS).flat();

describe('the painters in the real content', () => {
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
    for (const slug of PAINTERS) {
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

  it('are all artists, each joined to at least one other figure', () => {
    const joined = new Set(content.seed.figures.flatMap((figure) => figure.relations.flatMap((relation) => [figure.slug, relation.to])));
    for (const slug of PAINTERS) {
      expect(figureOf(slug).kind, slug).toBe('artist');
      expect(joined.has(slug), slug).toBe(true);
    }
  });

  it('can travel between the painters and on to the Ottoman court', () => {
    const journeys: [string, string][] = [
      ['leonardo-da-vinci', 'michelangelo'],
      ['rembrandt', 'munch'],
      ['monet', 'van-gogh'],
      ['picasso', 'dali'],
      ['botticelli', 'kahlo'],
      ['osman-hamdi-bey', 'abdulmecid-efendi'],
      ['abdulaziz', 'abdulmecid-efendi'],
    ];
    for (const [from, to] of journeys) {
      expect(findRoutes(world, from, to).length, `${from} -> ${to}`).toBeGreaterThan(0);
      expect(findRoutes(world, to, from).length, `${to} -> ${from}`).toBeGreaterThan(0);
    }
  });
});
