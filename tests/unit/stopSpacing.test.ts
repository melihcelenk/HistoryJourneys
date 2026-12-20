import { describe, expect, it } from 'vitest';
import { type PlacedStop, spaceStops } from '../../src/map/stopSpacing';
import { spacedCities } from '../../src/map/cityLabels';

const stop = (id: string, x: number, y: number, rank = 2, more: Partial<PlacedStop> = {}): PlacedStop => ({
  id,
  screen: { x, y },
  rank,
  fixed: false,
  pin: { width: 26, height: 26 },
  label: { width: 100, height: 34 },
  ...more,
});

describe('stops that are close on screen (reported 2026-12-20)', () => {
  it('leaves stops with room between them alone', () => {
    const { placements } = spaceStops([stop('a', 100, 100), stop('b', 400, 100)]);
    expect(placements.get('a')).toEqual({ shift: { x: 0, y: 0 }, label: true });
    expect(placements.get('b')).toEqual({ shift: { x: 0, y: 0 }, label: true });
  });

  it('puts a pin that would cover another beside it, and writes only one of the two labels', () => {
    // Istanbul, where the figure is, and Eskihisar 12 pixels away.
    const { placements } = spaceStops([stop('eskihisar', 112, 108), stop('istanbul', 100, 100, 0)]);
    expect(placements.get('istanbul')).toEqual({ shift: { x: 0, y: 0 }, label: true });
    const eskihisar = placements.get('eskihisar')!;
    expect(112 + eskihisar.shift.x - 100).toBeGreaterThanOrEqual(26);
    expect(108 + eskihisar.shift.y).toBe(100);
    expect(eskihisar.label).toBe(false);
  });

  it('moves to the side the place is really on', () => {
    const { placements } = spaceStops([stop('a', 100, 100, 0), stop('b', 92, 100)]);
    expect(placements.get('b')!.shift.x).toBeLessThan(0);
  });

  it('never covers a third pin while making room', () => {
    const stops = [stop('a', 100, 100, 0), stop('b', 105, 100), stop('c', 108, 102), stop('d', 98, 100)];
    const { placements } = spaceStops(stops);
    const centres = stops.map((item) => item.screen.x + placements.get(item.id)!.shift.x).sort((p, q) => p - q);
    for (let i = 1; i < centres.length; i++) expect(centres[i]! - centres[i - 1]!).toBeGreaterThanOrEqual(26);
  });

  it('keeps the mark under another figure where the figure stands', () => {
    const { placements } = spaceStops([stop('own', 100, 100, 0), stop('place', 110, 100, 1, { fixed: true })]);
    expect(placements.get('place')!.shift).toEqual({ x: 0, y: 0 });
  });

  it('always writes where the figure is, and leaves out a label that another pin would cover', () => {
    const { placements } = spaceStops([stop('current', 100, 100, 0), stop('below', 110, 140), stop('above', 110, 60)]);
    expect(placements.get('current')!.label).toBe(true);
    expect(placements.get('above')!.label).toBe(false);
  });

  it('keeps the other pins off the label of where the figure is', () => {
    // Zoomed in on the painted map, the place of Eskihisar is right on the label of Istanbul.
    const { placements } = spaceStops([stop('istanbul', 100, 100, 0), stop('eskihisar', 138, 127)]);
    const { shift } = placements.get('eskihisar')!;
    expect(127 + shift.y).toBe(100);
    expect(138 + shift.x - 100).toBeGreaterThanOrEqual(26);
  });

  it('leaves out the name of a city that a stop or its label would cover', () => {
    const { boxes } = spaceStops([stop('sayda', 300, 300)]);
    const cities = [
      { id: 'kudus', rank: 1, screen: { x: 300, y: 330 } },
      { id: 'kahire', rank: 2, screen: { x: 150, y: 450 } },
    ];
    expect([...spacedCities(cities, undefined, boxes)]).toEqual(['kahire']);
  });
});
