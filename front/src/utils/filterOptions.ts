/**
 * Choices offered for the year and price filters (listings page, search
 * alerts). Fixed market references — the usual brackets of used-car sites —
 * never derived from what has been entered in the app, so a customer can
 * look for (or be alerted about) a car the dealership does not have yet.
 */

/** Oldest year offered: older cars are collector cars, not the used-car market. */
export const FIRST_FILTER_YEAR = 1970;

/** Every model year from the next one (sold from the autumn) down to FIRST_FILTER_YEAR. */
export function yearOptions(today: Date = new Date()): number[] {
  const years: number[] = [];
  for (let year = today.getFullYear() + 1; year >= FIRST_FILTER_YEAR; year -= 1) years.push(year);
  return years;
}

/**
 * Price brackets in euros: fine steps where most used cars sell, wider ones
 * above, up to the luxury / sports-car market.
 */
export const PRICE_OPTIONS: readonly number[] = [
  500, 1_000, 1_500, 2_000, 2_500, 3_000, 4_000, 5_000, 6_000, 7_000, 8_000, 9_000,
  10_000, 12_500, 15_000, 17_500, 20_000, 22_500, 25_000, 27_500, 30_000, 35_000, 40_000, 45_000,
  50_000, 60_000, 70_000, 80_000, 90_000, 100_000, 125_000, 150_000, 175_000, 200_000,
  250_000, 300_000, 400_000, 500_000,
];

/**
 * Mileage brackets in km: every 5 000 km for nearly new cars, then the usual
 * steps of used-car sites up to high-mileage cars.
 */
export const MILEAGE_OPTIONS: readonly number[] = [
  5_000, 10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 70_000, 80_000, 90_000,
  100_000, 125_000, 150_000, 175_000, 200_000, 250_000, 300_000,
];

/**
 * The options plus the current value when it is not one of them (an old
 * link or alert with « 29 900 »), kept in the list's order, so the select
 * never silently drops a filter.
 */
export function withCurrentValue(options: readonly number[], value: string): number[] {
  const current = Number(value.trim());
  if (value.trim() === "" || !Number.isFinite(current) || options.includes(current)) return [...options];
  const descending = options.length > 1 && options[0] > options[1];
  return [...options, current].sort((a, b) => (descending ? b - a : a - b));
}
