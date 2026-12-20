import type { StopMarker } from './MapView';

interface Size {
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

/** A rectangle on screen. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PlacedStop {
  id: string;
  /** Where the place is on screen: the centre of the pin when nothing is in the way. */
  screen: Point;
  /** 0 for the most important; it decides which of two stops keeps its place and its label. */
  rank: number;
  /** A fixed pin stays on its place, because a figure stands on it. */
  fixed: boolean;
  pin: Size;
  label: Size;
}

export interface StopPlacement {
  /** How far the pin stands beside its place, in pixels. */
  shift: Point;
  /** Whether there is room for the label. */
  label: boolean;
}

/** Room between two pins that stand side by side. */
const PIN_GAP_PX = 2;
/** The label hangs this far below the pin (.map-stop__label in ui/theme/map.css). */
const LABEL_GAP_PX = 4;

const pinBox = ({ x, y }: Point, { width, height }: Size): Box => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

function labelBox({ x, y }: Point, { pin, label }: PlacedStop): Box {
  const top = y + pin.height / 2 + LABEL_GAP_PX;
  return { left: x - label.width / 2, right: x + label.width / 2, top, bottom: top + label.height };
}

/** The label of the most important stop. A label the style does not show has no size. */
const isAlwaysWritten = ({ rank, label }: PlacedStop): boolean => rank === 0 && label.width > 0;

export function overlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * The free spot nearest to the place of a stop: the place itself, or beside one of the pins that already stand.
 * `written` are the labels no pin may cover.
 */
function freeSpot(stop: PlacedStop, standing: Box[], written: Box[]): Point {
  const { screen, pin } = stop;
  if (stop.fixed) return screen;
  const beside = standing.flatMap((other) => {
    const y = (other.top + other.bottom) / 2;
    const step = pin.width / 2 + PIN_GAP_PX;
    return [
      { x: other.right + step, y },
      { x: other.left - step, y },
    ];
  });
  const distance = (spot: Point): number => Math.hypot(spot.x - screen.x, spot.y - screen.y);
  const isFree = (spot: Point): boolean => ![...standing, ...written].some((other) => overlap(pinBox(spot, pin), other));
  const free = [screen, ...beside].filter(isFree);
  free.sort((a, b) => distance(a) - distance(b));
  return free[0] ?? screen;
}

/**
 * Makes room between stops that are close on screen at the current zoom: a pin that would cover a more important one
 * stands beside it, and a label that would cover a pin or another label is left out. Zooming in gives each its own
 * place again. Also returns what the stops cover, which keeps the city labels out of their way.
 */
export function spaceStops(stops: PlacedStop[]): { placements: Map<string, StopPlacement>; boxes: Box[] } {
  const byRank = [...stops];
  byRank.sort((a, b) => a.rank - b.rank);
  const pins: { stop: PlacedStop; spot: Point; box: Box }[] = [];
  // Where the figure is stays written whatever is around it, so the other pins keep off that label.
  const alwaysWritten: Box[] = [];
  for (const stop of byRank) {
    const spot = freeSpot(
      stop,
      pins.map((pin) => pin.box),
      alwaysWritten,
    );
    if (isAlwaysWritten(stop)) alwaysWritten.push(labelBox(spot, stop));
    pins.push({ stop, spot, box: pinBox(spot, stop.pin) });
  }

  const labels: Box[] = [];
  const placements = new Map<string, StopPlacement>();
  for (const { stop, spot, box } of pins) {
    const written = labelBox(spot, stop);
    const others = pins.map((pin) => pin.box).filter((other) => other !== box);
    const isClear = ![...labels, ...others].some((other) => overlap(written, other));
    const label = isAlwaysWritten(stop) || (stop.label.width > 0 && isClear);
    if (label) labels.push(written);
    placements.set(stop.id, { shift: { x: spot.x - stop.screen.x, y: spot.y - stop.screen.y }, label });
  }
  return { placements, boxes: [...pins.map((pin) => pin.box), ...labels] };
}

interface MarkerSizes {
  /** What the sizes depend on; they are measured again when it changes. */
  key: string;
  pin: Size;
  label: Size;
}

/** Sizes by marker, so that moving the map does not measure the markers again in every frame. */
const measured = new WeakMap<HTMLElement, MarkerSizes>();

function sizesOf(marker: HTMLElement): MarkerSizes {
  // The text decides the size, and so do the fonts once they have loaded, the window and whether the figure is there (theme/map.css).
  const key = [marker.textContent, marker.dataset.current, document.fonts.status, window.innerWidth].join('|');
  const known = measured.get(marker);
  if (known?.key === key) return known;
  const size = (selector: string): Size => {
    const part = marker.querySelector<HTMLElement>(selector);
    return { width: part?.offsetWidth ?? 0, height: part?.offsetHeight ?? 0 };
  };
  const sizes = { key, pin: size('.map-stop__pins'), label: size('.map-stop__label') };
  measured.set(marker, sizes);
  return sizes;
}

/** A stop of the scene, its marker and where its place is on screen. */
export interface StopOnScreen {
  stop: StopMarker;
  marker: HTMLElement;
  screen: Point;
}

/** The figure in focus comes first, then the places other figures stand on, then the rest of the journey. */
function rankOf(stop: StopMarker): number {
  if (stop.order === null) return 1;
  return stop.current ? 0 : 2;
}

/** Applies `spaceStops` to the markers on the map and returns what they cover. */
export function applyStopSpacing(stops: StopOnScreen[]): Box[] {
  const placed = stops.map(({ stop, marker, screen }) => {
    const { pin, label } = sizesOf(marker);
    return { id: stop.id, screen, rank: rankOf(stop), fixed: stop.order === null, pin, label };
  });
  const { placements, boxes } = spaceStops(placed);
  for (const { stop, marker } of stops) {
    const placement = placements.get(stop.id);
    if (!placement) continue;
    marker.style.setProperty('--shift-x', `${placement.shift.x.toFixed(1)}px`);
    marker.style.setProperty('--shift-y', `${placement.shift.y.toFixed(1)}px`);
    marker.dataset.label = placement.label ? 'shown' : 'hidden';
  }
  return boxes;
}
