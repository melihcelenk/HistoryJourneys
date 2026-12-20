/** A ring of a polygon: points as [longitude, latitude]. */
export type Ring = number[][];

/** Turns a [longitude, latitude] point into canvas coordinates. */
export type Projector = (point: number[]) => { x: number; y: number };

interface GeoFeature<T> {
  geometry: { coordinates: T };
}

/** Downloads one of the map data files (public/geo) and returns the coordinates of its geometry. */
export async function fetchCoordinates<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Map data ${url} could not be loaded (HTTP ${response.status})`);
  const feature = (await response.json().catch(() => null)) as Partial<GeoFeature<T>> | null;
  const coordinates = feature?.geometry?.coordinates;
  if (coordinates === undefined) throw new Error(`Map data ${url} is not a GeoJSON feature with a geometry`);
  return coordinates;
}

function tracePoints(context: CanvasRenderingContext2D, project: Projector, points: number[][]): void {
  points.forEach((point, index) => {
    const { x, y } = project(point);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
}

/**
 * Starts a new path with every ring of the polygons; the caller fills or strokes it. The rings of the map data end
 * at the point they start from, so closePath is left out: in Chrome it takes longer with every ring already on the
 * path, seconds for the thousands of islands on the map.
 */
export function tracePolygons(context: CanvasRenderingContext2D, project: Projector, polygons: Ring[][]): void {
  context.beginPath();
  for (const polygon of polygons) {
    for (const ring of polygon) tracePoints(context, project, ring);
  }
}

/** Starts a new path with the given open lines; the caller strokes it. */
export function traceLines(context: CanvasRenderingContext2D, project: Projector, lines: number[][][]): void {
  context.beginPath();
  for (const line of lines) tracePoints(context, project, line);
}
