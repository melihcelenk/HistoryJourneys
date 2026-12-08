/** Gregorian year of the Hijra, the start of the Hijri calendar. */
const HIJRI_EPOCH_YEAR = 622;
/** 33 lunar Hijri years take about 32 solar years. */
const LUNAR_YEARS = 33;
const SOLAR_YEARS = 32;

/**
 * Approximate Hijri year for a Gregorian year (FR-26). A Hijri year spans parts
 * of two Gregorian years, so this is the Hijri year in which most of the
 * Gregorian year falls; it is meant for display next to the Gregorian year.
 */
export function toHijriYear(gregorianYear: number): number | null {
  if (gregorianYear < HIJRI_EPOCH_YEAR) return null;
  // The calendar starts at year one: there is no Hijri year zero.
  return Math.max(1, Math.round(((gregorianYear - HIJRI_EPOCH_YEAR) * LUNAR_YEARS) / SOLAR_YEARS));
}

/** Marks a year before Christ, as Turkish books write it ("milattan önce"). */
const BEFORE_CHRIST = 'MÖ';
/** Marks a year after Christ; written only when a range starts before Christ. */
const AFTER_CHRIST = 'MS';

/**
 * Formats a year for display. The content writes years before Christ as negative
 * numbers (-399 is 399 BC); they are shown as "MÖ 399".
 */
export function formatYear(year: number): string {
  return year < 0 ? `${BEFORE_CHRIST} ${-year}` : String(year);
}

/** Formats a year for the timeline, for example "1609 · H. 1018". */
export function formatYearWithHijri(gregorianYear: number): string {
  const hijri = toHijriYear(gregorianYear);
  const year = formatYear(gregorianYear);
  return hijri === null ? year : `${year} · H. ${hijri}`;
}

/** Formats a lifespan or reign, for example "1590–1617", "MÖ 470–399" or "MÖ 4–MS 65". */
export function formatYearRange(from: number, to: number): string {
  if (from === to) return formatYear(from);
  if (to < 0) return `${BEFORE_CHRIST} ${-from}–${-to}`;
  if (from < 0) return `${formatYear(from)}–${AFTER_CHRIST} ${to}`;
  return `${from}–${to}`;
}
