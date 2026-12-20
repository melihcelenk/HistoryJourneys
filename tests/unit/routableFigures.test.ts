import { join } from 'node:path';
import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildDatabase } from '../../src/data/buildDatabase';
import { SqliteContentRepository } from '../../src/data/SqliteContentRepository';
import { findRoutes, routableFigures } from '../../src/domain/routeEngine';
import type { World } from '../../src/domain/types';
import { loadContent } from '../../scripts/loadContent';
import { BUILT_AT, sampleWorld } from './fixtures';

/** The answer by the long way: every figure a route is found to or from. */
function byFindingRoutes(world: World, slug: string, end: 'from' | 'to'): string[] {
  return world.figures
    .map((figure) => figure.slug)
    .filter((other) => findRoutes(world, ...((end === 'from' ? [slug, other] : [other, slug]) as [string, string])).length > 0)
    .sort();
}

describe('routableFigures', () => {
  it('leaves out the figure itself and the ones nothing connects', () => {
    const world = sampleWorld();
    expect(routableFigures(world, 'a', 'from').has('d')).toBe(true);
    expect(routableFigures(world, 'a', 'from').has('a')).toBe(false);
    expect(routableFigures(world, 'a', 'from').has('lonely')).toBe(false);
    expect(routableFigures(world, 'lonely', 'from').size).toBe(0);
    expect(routableFigures(world, 'nobody', 'from').size).toBe(0);
  });

  describe('in the real content', () => {
    let world: World;
    beforeAll(async () => {
      const { seed } = loadContent(join(process.cwd(), 'content'));
      const repository = new SqliteContentRepository(buildDatabase(await initSqlJs(), seed, BUILT_AT));
      try {
        world = await repository.loadWorld();
      } finally {
        repository.close();
      }
    });

    it.each(['bach', 'ataturk', 'sokrates', 'kahlo', 'lao-zi'])('agrees with the routes that are found for %s', (slug) => {
      expect([...routableFigures(world, slug, 'from')].sort()).toEqual(byFindingRoutes(world, slug, 'from'));
      expect([...routableFigures(world, slug, 'to')].sort()).toEqual(byFindingRoutes(world, slug, 'to'));
    });
  });
});
