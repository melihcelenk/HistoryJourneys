import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildDatabase } from '../../src/data/buildDatabase';
import { validateContent } from '../../src/data/contentValidation';
import { SqliteContentRepository } from '../../src/data/SqliteContentRepository';
import { SUGGESTED_JOURNEYS } from '../../src/app/suggestions';
import { formatYearRange } from '../../src/domain/calendar';
import { findRoutes } from '../../src/domain/routeEngine';
import type { World } from '../../src/domain/types';
import { MAP_REGION } from '../../src/map/mapRegion';
import { loadContent } from '../../scripts/loadContent';
import { BUILT_AT } from './fixtures';

/** The ancient philosophers asked for on 2026-12-08, in the order they lived. */
const PHILOSOPHERS = [
  'thales',
  'anaksimandros',
  'pisagor',
  'zenon-elea',
  'sokrates',
  'platon',
  'diyojen',
  'aristoteles',
  'pyrrhon',
  'epikuros',
  'zenon-kition',
  'seneca',
  'neron',
] as const;
const LINE = 'antik-felsefe';

describe('the ancient philosophers in the real content', () => {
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

  it('has every one of them, in a line of their own, in the order they were born', () => {
    for (const slug of PHILOSOPHERS) expect(figureOf(slug), slug).toBeDefined();
    const line = content.seed.lines.find((candidate) => candidate.slug === LINE);
    expect(line?.members).toEqual([...PHILOSOPHERS]);
    const births = PHILOSOPHERS.map((slug) => figureOf(slug).birth.year);
    expect(births).toEqual([...births].sort((a, b) => a - b));
  });

  it('writes the years before Christ as negative numbers and shows them with MÖ', () => {
    const socrates = figureOf('sokrates');
    expect(socrates.birth.year).toBe(-470);
    expect(socrates.death.year).toBe(-399);
    expect(formatYearRange(socrates.birth.year, socrates.death.year)).toBe('MÖ 470–399');
    const seneca = figureOf('seneca');
    expect(formatYearRange(seneca.birth.year, seneca.death.year)).toBe('MÖ 4–MS 65');
  });

  it('keeps every stop within the life of the figure and on the map', () => {
    for (const slug of PHILOSOPHERS) {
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

  it('lists every place they bring in the registry of shared places', () => {
    const registry = readFileSync(join(process.cwd(), 'content', 'places-registry.md'), 'utf8');
    for (const slug of PHILOSOPHERS) {
      for (const stop of figureOf(slug).journey) expect(registry, `${slug} ${stop.place.slug}`).toContain(`| ${stop.place.slug} |`);
    }
  });

  it('joins teacher and student: Socrates taught Plato, Plato taught Aristotle, Seneca taught Nero', () => {
    const taught = (from: string, to: string) => figureOf(from).relations.some((relation) => relation.to === to && relation.type === 'taught');
    expect(taught('sokrates', 'platon')).toBe(true);
    expect(taught('platon', 'aristoteles')).toBe(true);
    expect(taught('seneca', 'neron')).toBe(true);
    expect(taught('thales', 'anaksimandros')).toBe(true);
  });

  it('can travel forward in time along the chain of teachers and influences', () => {
    // A route never goes back in time, so only figures that really reached one another are joined.
    const journeys: [string, string][] = [
      ['thales', 'neron'],
      ['anaksimandros', 'aristoteles'],
      ['pisagor', 'seneca'],
      ['zenon-elea', 'aristoteles'],
      ['sokrates', 'zenon-kition'],
      ['diyojen', 'neron'],
      ['pyrrhon', 'seneca'],
      ['epikuros', 'neron'],
    ];
    for (const [from, to] of journeys) {
      expect(findRoutes(world, from, to).length, `${from} -> ${to}`).toBeGreaterThan(0);
      expect(findRoutes(world, to, from).length, `${to} -> ${from}`).toBeGreaterThan(0);
    }
  });

  it('have a suggested journey of their own, second on the start screen', () => {
    const journey = SUGGESTED_JOURNEYS[1]!;
    expect([journey.from, journey.to]).toEqual(['thales', 'neron']);
    expect(findRoutes(world, journey.from, journey.to).length).toBeGreaterThan(0);
  });

  it('links only figures and concepts that exist', () => {
    const slugs = new Set(content.seed.figures.map((candidate) => candidate.slug));
    const concepts = new Set(content.seed.figures.flatMap((figure) => figure.concepts.map((concept) => concept.slug)));
    for (const slug of PHILOSOPHERS) {
      const texts = figureOf(slug)
        .actions.flatMap((action) => [action.cause, action.consequence, action.depth ?? ''])
        .join(' ');
      for (const [, target] of texts.matchAll(/\[\[f:([a-z0-9-]+)\|/g)) expect(slugs.has(target!), `${slug} -> ${target}`).toBe(true);
      for (const [, target] of texts.matchAll(/\[\[c:([a-z0-9-]+)\|/g)) expect(concepts.has(target!), `${slug} -> ${target}`).toBe(true);
    }
  });
});

describe('the Chinese philosophers in the real content', () => {
  const content = loadContent(join(process.cwd(), 'content'));
  const CHINESE = ['lao-zi', 'konfucyus'] as const;

  it('are on the map, which reaches as far east as China', () => {
    for (const slug of CHINESE) {
      const figure = content.seed.figures.find((candidate) => candidate.slug === slug)!;
      expect(figure, slug).toBeDefined();
      for (const stop of figure.journey) {
        expect(stop.place.lon, `${slug} ${stop.place.slug}`).toBeLessThan(MAP_REGION.east);
        expect(stop.place.lon, `${slug} ${stop.place.slug}`).toBeGreaterThan(100);
      }
    }
  });

  it('have a line of their own, Lao Zi first', () => {
    expect(content.seed.lines.find((line) => line.slug === 'cin-felsefesi')?.members).toEqual([...CHINESE]);
  });

  it('are joined: Lao Zi to Confucius', async () => {
    const repository = new SqliteContentRepository(buildDatabase(await initSqlJs(), content.seed, BUILT_AT));
    try {
      const world = await repository.loadWorld();
      expect(findRoutes(world, 'lao-zi', 'konfucyus').length).toBeGreaterThan(0);
    } finally {
      repository.close();
    }
  });
});
