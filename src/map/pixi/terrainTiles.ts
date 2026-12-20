/** The largest texture most phones accept, in pixels. */
export const MAX_TILE_SIZE = 4096;
/** Neighbouring tiles share this many columns of pixels, so that no seam shows between them when the map is scaled. */
const TILE_OVERLAP = 1;

/** A column of the painted map that is drawn as one texture. */
export interface TileColumn {
  x: number;
  width: number;
}

/** Cuts a map of the given width into columns that are narrow enough for one texture each. */
export function tileColumns(mapWidth: number): TileColumn[] {
  const columns: TileColumn[] = [];
  let x = 0;
  while (x + MAX_TILE_SIZE < mapWidth) {
    columns.push({ x, width: MAX_TILE_SIZE });
    x += MAX_TILE_SIZE - TILE_OVERLAP;
  }
  columns.push({ x, width: mapWidth - x });
  return columns;
}
