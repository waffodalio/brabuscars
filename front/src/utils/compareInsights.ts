import type { Listing } from "@/types/listing";
import { EQUIPMENT_GROUPS, type Equipment, type EquipmentGroup } from "@/types/listingDetails";

/**
 * The comparator's calculations, kept out of the page so they can be tested:
 * best value of a row, derived figures (age, km per year), each car's
 * strengths, the overall verdict, the equipment one item at a time and the
 * shared link.
 */

export type Best = "min" | "max";
export interface BestRule {
  pick: Best;
  of: (listing: Listing) => number | null;
}

/** Index of the best car for a rule, or -1 without a single clear winner. */
export function bestIndex(listings: Listing[], best: BestRule | undefined): number {
  if (!best || listings.length < 2) return -1;
  const values = listings.map(best.of);
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2 || known.every((value) => value === known[0])) return -1;
  const target = best.pick === "min" ? Math.min(...known) : Math.max(...known);
  return values.filter((value) => value === target).length === 1 ? values.indexOf(target) : -1;
}

/** Age in years (0 for a car of this year or next year's model). */
export function ageYears(listing: Pick<Listing, "year">, today: Date = new Date()): number {
  return Math.max(0, today.getFullYear() - listing.year);
}

/**
 * Average kilometres per year of use — tells a gently driven car from a
 * hard-used one better than the mileage alone. A car of this year counts as
 * one year.
 */
export function kmPerYear(listing: Pick<Listing, "year" | "mileage">, today: Date = new Date()): number {
  return Math.round(listing.mileage / Math.max(1, ageYears(listing, today)));
}

/** Price difference with the cheapest car (0 for the cheapest itself). */
export function priceGap(listing: Pick<Listing, "price">, listings: Pick<Listing, "price">[]): number {
  return listing.price - Math.min(...listings.map((other) => other.price));
}

/**
 * Wins per car: for each car (by index), the keys of the rows it wins.
 * `rules` maps a row key to its rule.
 */
export function winsByCar(listings: Listing[], rules: Record<string, BestRule>): string[][] {
  const wins: string[][] = listings.map(() => []);
  for (const [key, rule] of Object.entries(rules)) {
    const index = bestIndex(listings, rule);
    if (index >= 0) wins[index].push(key);
  }
  return wins;
}

/** The car winning the most rows, or -1 on a tie (or nothing won). */
export function overallWinner(wins: string[][]): number {
  const counts = wins.map((list) => list.length);
  const top = Math.max(0, ...counts);
  if (top === 0 || counts.filter((count) => count === top).length > 1) return -1;
  return counts.indexOf(top);
}

/** Do the cars differ on this value? (for « only the differences ») */
export function differs(values: unknown[]): boolean {
  const keys = values.map((value) => JSON.stringify(value ?? null));
  return keys.some((key) => key !== keys[0]);
}

/**
 * Equipment items at least one car has, by group in the usual order — the
 * rows of the detailed equipment section (an item no car has is left out).
 */
export function equipmentRows(listings: Pick<Listing, "equipment">[]): { group: EquipmentGroup; items: Equipment[] }[] {
  const owned = new Set(listings.flatMap((listing) => listing.equipment ?? []));
  return (Object.keys(EQUIPMENT_GROUPS) as EquipmentGroup[])
    .map((group) => ({ group, items: (EQUIPMENT_GROUPS[group] as readonly Equipment[]).filter((item) => owned.has(item)) }))
    .filter((section) => section.items.length > 0);
}

/** `?ids=3,7,12` of a shared comparison → the ids, valid and unique, at most `max`. */
export function idsFromParam(param: string | null, max: number): number[] {
  if (!param) return [];
  const ids = param
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, max);
}
