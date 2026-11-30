import type { FuelType, Transmission } from "../entities/vehicleTypes";

/** Saved searches per account: enough for real use, not a mailing tool. */
export const MAX_ALERTS_PER_USER = 10;

/** The criteria of an alert — the filters of the listings page (null = any). */
export interface AlertCriteria {
  brandId: number | null;
  modelId: number | null;
  categoryId: number | null;
  fuelType: FuelType | null;
  transmission: Transmission | null;
  minPrice: number | null;
  maxPrice: number | null;
  minYear: number | null;
  maxYear: number | null;
  maxMileage: number | null;
  search: string | null;
}

export const CRITERIA_KEYS = [
  "brandId",
  "modelId",
  "categoryId",
  "fuelType",
  "transmission",
  "minPrice",
  "maxPrice",
  "minYear",
  "maxYear",
  "maxMileage",
  "search",
] as const satisfies readonly (keyof AlertCriteria)[];

/** What a listing is matched on. */
export interface MatchableListing {
  brandId: number;
  modelId: number;
  categoryId: number | null;
  fuelType: FuelType;
  transmission: Transmission;
  price: number;
  year: number;
  mileage: number;
  title: string;
}

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/**
 * Does the listing match the alert? Same rules as the listings page filters
 * (`GET /api/listings`): bounds inclusive, free text searched in the title
 * (here also without accents or case).
 */
export function alertMatches(alert: AlertCriteria, listing: MatchableListing): boolean {
  if (alert.brandId !== null && alert.brandId !== listing.brandId) return false;
  if (alert.modelId !== null && alert.modelId !== listing.modelId) return false;
  if (alert.categoryId !== null && alert.categoryId !== listing.categoryId) return false;
  if (alert.fuelType !== null && alert.fuelType !== listing.fuelType) return false;
  if (alert.transmission !== null && alert.transmission !== listing.transmission) return false;
  if (alert.minPrice !== null && listing.price < alert.minPrice) return false;
  if (alert.maxPrice !== null && listing.price > alert.maxPrice) return false;
  if (alert.minYear !== null && listing.year < alert.minYear) return false;
  if (alert.maxYear !== null && listing.year > alert.maxYear) return false;
  if (alert.maxMileage !== null && listing.mileage > alert.maxMileage) return false;
  if (alert.search !== null && !normalize(listing.title).includes(normalize(alert.search))) return false;
  return true;
}

/**
 * An alert must name at least one criterion: one without any would announce
 * every new car, which is not a search.
 */
export function hasCriteria(alert: AlertCriteria): boolean {
  return CRITERIA_KEYS.some((key) => (key === "search" ? Boolean(alert.search?.trim()) : alert[key] !== null));
}

/** Two alerts with the same criteria (the free text compared without case / accents). */
export function sameCriteria(a: AlertCriteria, b: AlertCriteria): boolean {
  return CRITERIA_KEYS.every((key) =>
    key === "search"
      ? normalize(a.search ?? "") === normalize(b.search ?? "")
      : a[key] === b[key],
  );
}
