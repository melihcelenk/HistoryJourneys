import { formatYearRange } from '../domain/calendar';
import { LANDMARK_CITIES } from './landmarks';
import { lifespan, rolesLine } from '../ui/figureLabels';
import { scenePageOf } from '../ui/scenes';
import { currentStopIndex, groupIndexOf, type JourneyGroup, journeyGroups, shownGroup, spotName } from '../domain/journey';
import type { FigureCard, JourneyStop, VisitedPlace } from '../domain/types';
import type { CityMarker, FigureMarker, LonLat, MapScene, StopMarker, StopVisit } from './MapView';
import { isSamePlace } from './samePlace';

export interface SceneInput {
  places: VisitedPlace[];
  /** Cards of the figures on the route, in route order (cards not loaded yet are left out). */
  routeCards: FigureCard[];
  /** Card of the figure in front of the reader, on the route or on a detour. */
  activeCard: FigureCard | null;
  year: number;
  /** Whether the journey of the figure in focus is shown, one group of stops at a time. */
  showJourney: boolean;
  /** Whether the lines between stops are drawn: the journey path and the trails of the other figures. On unless switched off. */
  showLines?: boolean;
  /** The stop playback is telling about: that figure stands there even if a later stop shares the year. */
  spotlight?: { figure: string; stopIndex: number };
}

/** How many of the most visited places get an ambient city label. */
const MAX_CITY_LABELS = 14;
/** Places closer than this (in degrees) share one label, so that buildings of one city do not pile up. */
const CITY_MERGE_DEGREES = 0.4;

function positionOf(place: { lon: number; lat: number }): LonLat {
  return [place.lon, place.lat];
}

function isNear(a: LonLat, b: LonLat): boolean {
  return Math.abs(a[0] - b[0]) < CITY_MERGE_DEGREES && Math.abs(a[1] - b[1]) < CITY_MERGE_DEGREES;
}

/** Short city name of a place such as "Topkapı Sarayı, İstanbul". */
function cityName(place: { nameTr: string }): string {
  return place.nameTr.split(',').at(-1)?.trim() ?? place.nameTr;
}

/**
 * The city labels: the most visited places first, then the landmark centres of the regions no figure has visited.
 * Rank follows that order; the renderers leave out a label that would crowd a better-ranked one at the current zoom.
 */
function buildCities(places: VisitedPlace[], taken: LonLat[]): CityMarker[] {
  const cities: CityMarker[] = [];
  const occupied = [...taken];
  const add = (id: string, position: LonLat, name: string): void => {
    if (occupied.some((other) => isNear(other, position))) return;
    cities.push({ id, position, name, rank: cities.length + 1 });
    occupied.push(position);
  };
  for (const place of places) {
    if (cities.length >= MAX_CITY_LABELS) break;
    add(place.slug, positionOf(place), cityName(place));
  }
  for (const landmark of LANDMARK_CITIES) add(landmark.id, positionOf(landmark), landmark.name);
  return cities;
}

/** A figure that has a record for the year, and the stop it is at. */
interface Presence {
  card: FigureCard;
  stop: JourneyStop;
  stopIndex: number;
}

/** Finds where each figure is in the year; figures without a record for the year are left out. */
function findPresent(cards: FigureCard[], input: SceneInput): Presence[] {
  return cards.flatMap((card) => {
    const told = input.spotlight?.figure === card.slug ? input.spotlight.stopIndex : undefined;
    const stopIndex = currentStopIndex(card, card.journey, input.year, told);
    const stop = card.journey[stopIndex];
    return stop ? [{ card, stop, stopIndex }] : [];
  });
}

/** A stop of a journey and what the map says of it. */
interface PlacedVisit {
  stop: JourneyStop;
  visit: StopVisit;
}

function visitOf(stop: JourneyStop, flags: Pick<StopVisit, 'order' | 'target' | 'reached' | 'current'>): StopVisit {
  return {
    name: spotName(stop.place.nameTr),
    historicName: stop.place.historicName,
    // Several figures may stand at one place, each with its own years; only a journey stop has years of its own.
    years: flags.order === null ? '' : formatYearRange(stop.from, stop.to),
    event: stop.event,
    precision: stop.precision,
    ...flags,
  };
}

/** What the label of a place says: the visit the year is in; otherwise the place, or its city, with the years of all visits. */
function labelOf([first, ...again]: [PlacedVisit, ...PlacedVisit[]]): Pick<StopMarker, 'name' | 'years'> {
  const visits = [first, ...again];
  const sameName = again.every(({ visit }) => visit.name === first.visit.name);
  const present = visits.find(({ visit }) => visit.current);
  if (present && !sameName) return { name: present.visit.name, years: present.visit.years };
  const city = cityName(first.stop.place);
  const sameCity = again.every(({ stop }) => cityName(stop.place) === city);
  return {
    name: sameName || !sameCity ? first.visit.name : city,
    years: visits.map(({ visit }) => visit.years).join(' · '),
  };
}

/** The marker of a place and the visits to it, in the order of the journey. */
function stopMarker(id: string, placed: [PlacedVisit, ...PlacedVisit[]]): StopMarker {
  const [first] = placed;
  const visits = placed.map(({ visit }) => visit);
  const present = placed.find(({ visit }) => visit.current) ?? first;
  return {
    id,
    position: positionOf(present.stop.place),
    ...labelOf(placed),
    order: first.visit.order,
    target: first.visit.target,
    reached: visits.some((visit) => visit.reached),
    current: visits.some((visit) => visit.current),
    visits,
  };
}

/**
 * The stops of the open journey that are shown: the group the reader is at,
 * each with its number in the whole journey. A long journey drawn at once
 * covers the map, so it is shown one group at a time. Stops at the same place
 * share one marker, so that none of them covers another.
 */
function buildJourneyStops(
  card: FigureCard,
  group: JourneyGroup,
  year: number,
  current: JourneyStop | undefined,
  toldIndex: number | undefined,
): StopMarker[] {
  const places: [PlacedVisit, ...PlacedVisit[]][] = [];
  for (let stopIndex = group.first; stopIndex <= group.last; stopIndex++) {
    const stop = card.journey[stopIndex];
    if (!stop) continue;
    const visit = visitOf(stop, {
      order: stopIndex + 1,
      target: { figure: card.slug, stopIndex },
      // While a stop is told the figure stands there: a later stop is not reached yet, even one of the same year.
      reached: toldIndex === undefined ? stop.from <= year : stopIndex <= toldIndex,
      current: stop === current,
    });
    const known = places.find(([first]) => isSamePlace(positionOf(first.stop.place), positionOf(stop.place)));
    if (known) known.push({ stop, visit });
    else places.push([{ stop, visit }]);
  }
  return places.map((visits) => stopMarker(`${card.slug}:${(visits[0].visit.order ?? 1) - 1}`, visits));
}

/** One label per place where a figure stands this year; places that a shown stop of an open journey marks are skipped. */
function buildPlaceLabels(present: Presence[], marked: LonLat[]): StopMarker[] {
  const labelled = new Set<string>();
  const labels: StopMarker[] = [];
  for (const { stop } of present) {
    if (labelled.has(stop.place.slug) || marked.some((place) => isSamePlace(place, positionOf(stop.place)))) continue;
    labelled.add(stop.place.slug);
    const visit = visitOf(stop, { order: null, target: null, reached: true, current: true });
    labels.push(stopMarker(`place:${stop.place.slug}`, [{ stop, visit }]));
  }
  return labels;
}

function buildFigures(present: Presence[], activeSlug: string | undefined): FigureMarker[] {
  const stacks = new Map<string, number>();
  // The focused figure is placed first so that it stands on the spot itself.
  const ordered = [...present].sort((a, b) => Number(b.card.slug === activeSlug) - Number(a.card.slug === activeSlug));
  return ordered.map(({ card, stop }) => {
    const stackIndex = stacks.get(stop.place.slug) ?? 0;
    stacks.set(stop.place.slug, stackIndex + 1);
    return {
      slug: card.slug,
      position: positionOf(stop.place),
      name: card.nameTr,
      kind: card.kind,
      portrait: Boolean(card.portrait),
      focused: card.slug === activeSlug,
      roles: rolesLine(card),
      years: lifespan(card),
      scenePage: scenePageOf(card.slug),
      stackIndex,
    };
  });
}

/**
 * The way a figure came to where it is: the stops of its current group up to the current one. Like an open
 * journey, a trail is kept to one group of stops; the whole way of a long journey would cover the map.
 */
function trailOf({ card, stopIndex }: Presence): LonLat[] {
  const trail: LonLat[] = [];
  const groupStart = journeyGroups(card.journey.length)[groupIndexOf(stopIndex)]?.first ?? 0;
  for (const stop of card.journey.slice(groupStart, stopIndex + 1)) {
    const position = positionOf(stop.place);
    const previous = trail.at(-1);
    if (!previous || previous[0] !== position[0] || previous[1] !== position[1]) trail.push(position);
  }
  return trail;
}

/** The journey that is open on the map: whose it is, the markers of its stops that are shown, and the way through those stops. */
interface OpenJourney {
  slug: string | null;
  stops: StopMarker[];
  path: LonLat[];
}

const NO_JOURNEY: OpenJourney = { slug: null, stops: [], path: [] };

/** The shown group of the journey of the figure in focus, unless the journey is switched off. */
function openJourney(input: SceneInput, present: Presence[]): OpenJourney {
  const card = input.showJourney ? input.activeCard : null;
  if (!card) return NO_JOURNEY;
  const told = input.spotlight?.figure === card.slug ? input.spotlight.stopIndex : undefined;
  const group = shownGroup(card, card.journey, input.year, told);
  if (!group) return { ...NO_JOURNEY, slug: card.slug };
  const current = present.find((presence) => presence.card.slug === card.slug)?.stop;
  return {
    slug: card.slug,
    stops: buildJourneyStops(card, group, input.year, current, told),
    path: card.journey.slice(group.first, group.last + 1).map((stop) => positionOf(stop.place)),
  };
}

/**
 * Builds what the map shows for a year (FR-13, FR-14): ambient cities, every
 * figure that has a record for the year at its place and, unless switched
 * off, the journey of the figure in focus, one group of stops at a time. When
 * no journey is open, each figure has the trail that led it to where it stands.
 */
export function buildScene(input: SceneInput): MapScene {
  const { activeCard, routeCards } = input;
  const onRoute = activeCard !== null && routeCards.some((card) => card.slug === activeCard.slug);
  const present = findPresent(activeCard && !onRoute ? [...routeCards, activeCard] : routeCards, input);

  const journey = openJourney(input, present);
  const journeyStops = journey.stops;
  const others = present.filter((presence) => presence.card.slug !== journey.slug);
  // Only the stops that are shown mark their place; a place of the journey outside the shown group still needs a label.
  const stops = [...journeyStops, ...buildPlaceLabels(others, journey.path)];
  // Journeys are in chronological order (content validation), so the reached stops are the first ones.
  const reachedCount = journeyStops.flatMap((stop) => stop.visits).filter((visit) => visit.reached).length;
  const figures = buildFigures(present, activeCard?.slug);
  const showLines = input.showLines ?? true;
  const journeyPath = showLines ? journey.path : [];

  return {
    cities: buildCities(
      input.places,
      stops.map((stop) => stop.position),
    ),
    stops,
    figures,
    // While a journey is open its path is the only line on the map: the trails of the figures who happen to be
    // around that year would cross it and read as part of it.
    trails: showLines && journey.slug === null ? others.map(trailOf).filter((trail) => trail.length > 1) : [],
    journeyReached: journeyPath.slice(0, reachedCount),
    // The path ahead starts at the last reached stop so that the two lines join.
    journeyAhead: journeyPath.slice(Math.max(reachedCount - 1, 0)),
    focusPoints: focusPointsOf(activeCard, journey.path, figures),
    focus: figures.find((figure) => figure.focused)?.position ?? null,
  };
}

/** What the camera frames: the stops that are shown, the whole journey while it is hidden, or the figures of the overview. */
function focusPointsOf(activeCard: FigureCard | null, shownPath: LonLat[], figures: FigureMarker[]): LonLat[] {
  if (shownPath.length > 0) return shownPath;
  if (activeCard) return activeCard.journey.map((stop) => positionOf(stop.place));
  return figures.map((figure) => figure.position);
}

/** The points the camera should frame for a scene. */
export function framingPoints(scene: MapScene): LonLat[] {
  return scene.focusPoints;
}
