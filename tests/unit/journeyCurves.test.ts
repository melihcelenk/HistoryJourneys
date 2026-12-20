import { describe, expect, it } from 'vitest';
import { curvedTrail, journeyLegs } from '../../src/map/journeyCurves';
import type { LonLat } from '../../src/map/MapView';

const TOPKAPI: LonLat = [28.98, 41.01];
const SOFIA: LonLat = [23.32, 42.7];
const EDIRNE: LonLat = [26.56, 41.68];
const SULEYMANIYE: LonLat = [28.96, 41.02];

/** Which side of the straight line from a to b a point lies on; the sign tells the side. */
function side(a: LonLat, b: LonLat, point: LonLat): number {
  return Math.sign((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]));
}
const middle = (points: LonLat[]): LonLat => points[Math.floor(points.length / 2)]!;

describe('the lines of a journey (reported 2026-12-20: the way back covered the way there)', () => {
  it('begins and ends each leg at its stops', () => {
    const [leg] = journeyLegs([TOPKAPI, SOFIA], []);
    expect(leg!.points[0]).toEqual(TOPKAPI);
    expect(leg!.points.at(-1)).toEqual(SOFIA);
    expect(leg!.points.length).toBeGreaterThan(10);
  });

  it('bows the way there and the way back to opposite sides', () => {
    const [there, back] = journeyLegs([TOPKAPI, SOFIA, TOPKAPI], []);
    expect(side(TOPKAPI, SOFIA, middle(there!.points))).toBe(-side(TOPKAPI, SOFIA, middle(back!.points)));
  });

  it('keeps a way back through another town clear of the way there', () => {
    const [there, ...back] = journeyLegs([TOPKAPI, SOFIA, EDIRNE, SULEYMANIYE], []);
    const thereSide = side(TOPKAPI, SOFIA, middle(there!.points));
    for (const leg of back) expect(side(leg.points[0]!, leg.points.at(-1)!, middle(leg.points))).toBe(side(SOFIA, TOPKAPI, middle(journeyLegs([SOFIA, TOPKAPI], [])[0]!.points)));
    expect(thereSide).not.toBe(0);
  });

  it('gives a leg travelled again in the same direction a line of its own', () => {
    const legs = journeyLegs([TOPKAPI, SOFIA, SULEYMANIYE, SOFIA], []);
    const [first, , again] = legs;
    expect(Math.abs(middle(first!.points)[1] - middle(again!.points)[1])).toBeGreaterThan(0.1);
  });

  it('joins the two parts of the journey and says which legs are reached', () => {
    const legs = journeyLegs([TOPKAPI, SOFIA], [SOFIA, EDIRNE, SULEYMANIYE]);
    expect(legs.map((leg) => leg.reached)).toEqual([true, false, false]);
    expect(journeyLegs([], [TOPKAPI, SOFIA]).map((leg) => leg.reached)).toEqual([false]);
    expect(journeyLegs([TOPKAPI], [TOPKAPI, SOFIA]).map((leg) => leg.reached)).toEqual([false]);
    expect(journeyLegs([], [])).toEqual([]);
    expect(journeyLegs([TOPKAPI], [TOPKAPI])).toEqual([]);
  });

  it('points an arrow the way the figure went, in degrees clockwise from east', () => {
    const [east] = journeyLegs([[10, 40], [20, 40]], []);
    expect(east!.arrow!.angle).toBeCloseTo(0, 5);
    const [south] = journeyLegs([[10, 50], [10, 40]], []);
    expect(south!.arrow!.angle).toBeCloseTo(90, 5);
    expect(east!.arrow!.position[0]).toBeCloseTo(15, 5);
  });

  it('has no arrow on a step within one city', () => {
    const legs = journeyLegs([SOFIA, TOPKAPI, SULEYMANIYE], []);
    expect(legs[0]!.arrow).not.toBeNull();
    expect(legs.at(-1)!.arrow).toBeNull();
  });

  it('curves the trail of a figure in the overview by the same rule', () => {
    const trail = curvedTrail([TOPKAPI, SOFIA, EDIRNE]);
    const legs = journeyLegs([TOPKAPI, SOFIA, EDIRNE], []);
    expect(trail).toEqual([...legs[0]!.points, ...legs[1]!.points.slice(1)]);
  });
});
