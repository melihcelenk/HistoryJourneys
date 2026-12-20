import { type Box, overlap } from './stopSpacing';

/**
 * How close two city labels may come on screen, in pixels: a label is about this wide and tall with its dot. Closer
 * than this the less important one is left out, so a zoomed-out map shows a few well-spread centres (Istanbul, not
 * Istanbul and Edirne on top of each other) and more appear as the reader zooms in. Both map renderers use this.
 */
export const CITY_LABEL_GAP = { x: 96, y: 30 } as const;

interface PlacedCity {
  id: string;
  /** 1 for the most important; decides which of two crowding labels stays. */
  rank: number;
  screen: { x: number; y: number };
}

/** About what the dot of a city and the name under it take up on screen. */
const cityBox = ({ screen: { x, y } }: PlacedCity): Box => ({ left: x - 34, right: x + 34, top: y - 6, bottom: y + 22 });

/**
 * The ids of the cities to write: the most important first, each kept only if no kept label is too close. A label whose
 * text would reach under the card on the left (screen x up to `coveredLeft`) is left out too, rather than cut in half,
 * and so is one that a stop or its label would cover (`stops`).
 */
export function spacedCities(cities: PlacedCity[], coveredLeft = Number.NEGATIVE_INFINITY, stops: Box[] = []): Set<string> {
  const kept: PlacedCity[] = [];
  for (const city of [...cities].sort((a, b) => a.rank - b.rank)) {
    if (city.screen.x - CITY_LABEL_GAP.x / 4 < coveredLeft) continue;
    if (stops.some((box) => overlap(cityBox(city), box))) continue;
    const crowded = kept.some(
      (other) =>
        Math.abs(other.screen.x - city.screen.x) < CITY_LABEL_GAP.x &&
        Math.abs(other.screen.y - city.screen.y) < CITY_LABEL_GAP.y,
    );
    if (!crowded) kept.push(city);
  }
  return new Set(kept.map((city) => city.id));
}

/** Shows or hides the anchors of city labels as `spacedCities` decides; a hidden label fades out and takes no clicks. */
export function applySpacing(anchors: Iterable<[id: string, anchor: HTMLElement]>, shown: Set<string>): void {
  for (const [id, anchor] of anchors) {
    if (shown.has(id)) delete anchor.dataset.crowded;
    else anchor.dataset.crowded = 'true';
  }
}
