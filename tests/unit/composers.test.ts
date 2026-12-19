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

/** The composers asked for on 2026-12-19, grouped by period, each group in the order they were born. */
const PERIODS: Record<string, string[]> = {
  'barok-muzik': ['vivaldi', 'bach', 'handel'],
  'klasik-donem-muzigi': ['haydn', 'mozart', 'beethoven'],
  'romantik-muzik': ['schubert', 'chopin', 'wagner', 'verdi', 'brahms', 'caykovski'],
  izlenimcilik: ['debussy', 'satie'],
  'yirminci-yuzyil-muzigi': ['stravinski', 'prokofyev'],
  'klasik-turk-musikisi': ['itri', 'dede-efendi'],
  'gec-osmanli-musikisi': ['tanburi-cemil-bey'],
  'turk-besleri': ['cemal-resit-rey', 'ulvi-cemal-erkin', 'ahmet-adnan-saygun'],
};
const COMPOSERS = Object.values(PERIODS).flat();

describe('the composers in the real content', () => {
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

  it('has all 22 as artists, each period in a line of its own, in the order they were born', () => {
    expect(COMPOSERS).toHaveLength(22);
    for (const [slug, members] of Object.entries(PERIODS)) {
      expect(content.seed.lines.find((line) => line.slug === slug)?.members, slug).toEqual(members);
      const births = members.map((member) => figureOf(member).birth.year);
      expect(births, slug).toEqual([...births].sort((a, b) => a - b));
    }
    for (const slug of COMPOSERS) expect(figureOf(slug).kind, slug).toBe('artist');
  });

  it('keeps every stop within the life of the composer and on the map', () => {
    for (const slug of COMPOSERS) {
      const figure = figureOf(slug);
      for (const stop of figure.journey) {
        const where = `${slug} ${stop.place.slug}`;
        expect(stop.from, where).toBeGreaterThanOrEqual(figure.birth.year);
        expect(stop.to, where).toBeLessThanOrEqual(figure.death.year);
        expect(stop.place.lon, where).toBeGreaterThan(MAP_REGION.west);
        expect(stop.place.lon, where).toBeLessThan(MAP_REGION.east);
        expect(stop.place.lat, where).toBeGreaterThan(MAP_REGION.south);
        expect(stop.place.lat, where).toBeLessThan(MAP_REGION.north);
      }
    }
  });

  it('follows Stravinsky, Prokofiev and Tchaikovsky to America, which the map now reaches', () => {
    const americanStops = (slug: string) => figureOf(slug).journey.filter((stop) => stop.place.lon < -60).map((stop) => stop.place.slug);
    expect(americanStops('stravinski')).toEqual(['los-angeles', 'new-york']);
    expect(americanStops('prokofyev')).toEqual(['new-york', 'sikago']);
    expect(americanStops('caykovski')).toEqual(['new-york']);
    expect(MAP_REGION.west).toBeLessThan(-118.25);
  });

  it('lists every place they bring in the registry of shared places', () => {
    const registry = readFileSync(join(process.cwd(), 'content', 'places-registry.md'), 'utf8');
    for (const slug of COMPOSERS) {
      for (const stop of figureOf(slug).journey) expect(registry, `${slug} ${stop.place.slug}`).toContain(`| ${stop.place.slug} |`);
    }
  });

  it('joins every composer to at least one other figure', () => {
    const joined = new Set(content.seed.figures.flatMap((figure) => figure.relations.flatMap((relation) => [figure.slug, relation.to])));
    for (const slug of COMPOSERS) expect(joined.has(slug), slug).toBe(true);
  });

  it('joins teacher and student, and the court composers to the sultans they served', () => {
    const has = (from: string, type: string, to: string) => figureOf(from).relations.some((relation) => relation.to === to && relation.type === type);
    expect(has('haydn', 'taught', 'beethoven')).toBe(true);
    expect(has('itri', 'served_under', 'mehmed-iv')).toBe(true);
    expect(has('dede-efendi', 'served_under', 'selim-iii')).toBe(true);
    expect(has('dede-efendi', 'served_under', 'mahmud-ii')).toBe(true);
  });

  it('can travel forward in time across the periods', () => {
    const journeys: [string, string][] = [
      ['vivaldi', 'stravinski'],
      ['bach', 'debussy'],
      ['handel', 'beethoven'],
      ['haydn', 'prokofyev'],
      ['mozart', 'caykovski'],
      ['schubert', 'brahms'],
      ['satie', 'stravinski'],
      ['debussy', 'cemal-resit-rey'],
      ['itri', 'dede-efendi'],
    ];
    for (const [from, to] of journeys) {
      expect(findRoutes(world, from, to).length, `${from} -> ${to}`).toBeGreaterThan(0);
      expect(findRoutes(world, to, from).length, `${to} -> ${from}`).toBeGreaterThan(0);
    }
  });

  it('keeps a licence doubt in the content files only, never in the database the app loads', () => {
    expect(figureOf('ulvi-cemal-erkin').portrait?.licenseDoubt?.reason).toBeTruthy();
    const doubted = content.seed.figures.filter((figure) => figure.portrait?.licenseDoubt);
    expect(doubted.length).toBeGreaterThan(0);
    for (const figure of doubted) {
      const loaded = world.figures.find((candidate) => candidate.slug === figure.slug);
      expect(loaded?.portrait, figure.slug).toBeDefined();
      expect(JSON.stringify(loaded), figure.slug).not.toContain(figure.portrait!.licenseDoubt!.reason);
      expect(Object.keys(loaded!.portrait!), figure.slug).not.toContain('licenseDoubt');
    }
  });

  it('links only figures and concepts that exist', () => {
    const slugs = new Set(content.seed.figures.map((candidate) => candidate.slug));
    const concepts = new Set(content.seed.figures.flatMap((figure) => figure.concepts.map((concept) => concept.slug)));
    for (const slug of COMPOSERS) {
      const figure = figureOf(slug);
      const texts = [...figure.summary, ...figure.actions.flatMap((action) => [action.cause, action.consequence, action.depth ?? ''])].join(' ');
      for (const [, target] of texts.matchAll(/\[\[f:([a-z0-9-]+)\|/g)) expect(slugs.has(target!), `${slug} -> ${target}`).toBe(true);
      for (const [, target] of texts.matchAll(/\[\[c:([a-z0-9-]+)\|/g)) expect(concepts.has(target!), `${slug} -> ${target}`).toBe(true);
    }
  });
});
