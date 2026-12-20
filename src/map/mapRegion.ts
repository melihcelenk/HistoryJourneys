/** The part of the world the game map covers, in degrees. */
export const MAP_REGION = {
  // In the Bering Strait: Alaska is on the map whole and Siberia, beyond the date line, is not.
  west: -168.5,
  south: 3,
  east: 125,
  north: 67,
} as const;

/** Where the map opens: the Ottoman heartland around the Sea of Marmara. */
export const MAP_HOME = { lon: 29, lat: 39.5, zoom: 4.2 } as const;
