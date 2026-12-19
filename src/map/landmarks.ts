/**
 * Well-known centres that name the parts of the map no figure has visited yet, so the reader can tell where they are
 * looking. They come after the visited places, most important first: where two would crowd each other from afar the
 * one higher in this list is written (src/map/cityLabels.ts), and a visited place near one is written instead of it.
 * Modern Turkish names, as the rest of the map uses.
 */
export const LANDMARK_CITIES: readonly { id: string; name: string; lon: number; lat: number }[] = [
  { id: 'landmark-londra', name: 'Londra', lon: -0.13, lat: 51.51 },
  { id: 'landmark-paris', name: 'Paris', lon: 2.35, lat: 48.86 },
  { id: 'landmark-roma', name: 'Roma', lon: 12.5, lat: 41.9 },
  { id: 'landmark-berlin', name: 'Berlin', lon: 13.4, lat: 52.52 },
  { id: 'landmark-viyana', name: 'Viyana', lon: 16.37, lat: 48.21 },
  { id: 'landmark-moskova', name: 'Moskova', lon: 37.62, lat: 55.76 },
  { id: 'landmark-st-petersburg', name: 'St. Petersburg', lon: 30.32, lat: 59.94 },
  { id: 'landmark-madrid', name: 'Madrid', lon: -3.7, lat: 40.42 },
  { id: 'landmark-atina', name: 'Atina', lon: 23.73, lat: 37.98 },
  { id: 'landmark-kahire', name: 'Kahire', lon: 31.24, lat: 30.04 },
  { id: 'landmark-kudus', name: 'Kudüs', lon: 35.21, lat: 31.77 },
  { id: 'landmark-bagdat', name: 'Bağdat', lon: 44.36, lat: 33.31 },
  { id: 'landmark-tahran', name: 'Tahran', lon: 51.39, lat: 35.69 },
  { id: 'landmark-delhi', name: 'Delhi', lon: 77.21, lat: 28.61 },
  { id: 'landmark-pekin', name: 'Pekin', lon: 116.4, lat: 39.9 },
  { id: 'landmark-sanghay', name: 'Şanghay', lon: 121.47, lat: 31.23 },
  { id: 'landmark-mumbai', name: 'Mumbai', lon: 72.88, lat: 19.08 },
  { id: 'landmark-kalkuta', name: 'Kalküta', lon: 88.36, lat: 22.57 },
  { id: 'landmark-mekke', name: 'Mekke', lon: 39.83, lat: 21.42 },
  { id: 'landmark-semerkant', name: 'Semerkant', lon: 66.97, lat: 39.65 },
  { id: 'landmark-lizbon', name: 'Lizbon', lon: -9.14, lat: 38.72 },
  { id: 'landmark-varsova', name: 'Varşova', lon: 21.01, lat: 52.23 },
  { id: 'landmark-kiev', name: 'Kiev', lon: 30.52, lat: 50.45 },
  { id: 'landmark-stockholm', name: 'Stockholm', lon: 18.07, lat: 59.33 },
  { id: 'landmark-reykjavik', name: 'Reykjavík', lon: -21.94, lat: 64.15 },
  { id: 'landmark-sam', name: 'Şam', lon: 36.29, lat: 33.51 },
  { id: 'landmark-isfahan', name: 'İsfahan', lon: 51.67, lat: 32.65 },
  { id: 'landmark-fas', name: 'Fas', lon: -5.0, lat: 34.03 },
  { id: 'landmark-tunus', name: 'Tunus', lon: 10.18, lat: 36.81 },
  { id: 'landmark-timbuktu', name: 'Timbuktu', lon: -3.0, lat: 16.77 },
  { id: 'landmark-sian', name: 'Şian', lon: 108.94, lat: 34.34 },
  { id: 'landmark-washington', name: 'Washington', lon: -77.04, lat: 38.91 },
  { id: 'landmark-sikago', name: 'Şikago', lon: -87.63, lat: 41.88 },
  { id: 'landmark-meksiko', name: 'Meksiko', lon: -99.13, lat: 19.43 },
  { id: 'landmark-havana', name: 'Havana', lon: -82.37, lat: 23.11 },
  { id: 'landmark-san-francisco', name: 'San Francisco', lon: -122.42, lat: 37.77 },
];
