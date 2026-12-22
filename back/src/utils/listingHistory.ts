import type { Listing } from "../entities/Listing";

export const HISTORY_ACTIONS = ["created", "updated", "status", "deleted"] as const;
export type HistoryAction = (typeof HISTORY_ACTIONS)[number];

/** One changed field. Text and lists carry no values: only the fact they changed. */
export interface HistoryChange {
  field: string;
  from?: unknown;
  to?: unknown;
}

/** Scalar fields whose old and new values are kept (price, mileage, status…). */
const VALUE_FIELDS = [
  "title",
  "price",
  "year",
  "mileage",
  "modelId",
  "categoryId",
  "fuelType",
  "transmission",
  "power",
  "doors",
  "color",
  "euroNorm",
  "co2",
  "hasCarPass",
  "warrantyMonths",
  "warrantyKind",
] as const;

/** Long text: only « changed » is kept (the value would bloat the history). */
const TEXT_FIELDS = ["description", "warrantyNotes"] as const;

/** Lists: compared without regard to order; only « changed » is kept. */
const LIST_FIELDS = ["equipment", "warrantyCoverage", "warrantyCustom"] as const;

export type ListingSnapshot = Record<string, unknown>;

const FIELDS = [...VALUE_FIELDS, ...TEXT_FIELDS, ...LIST_FIELDS];

/** The tracked fields of a listing, normalised (`undefined` → `null`, decimals → numbers). */
export function snapshotOf(listing: Listing): ListingSnapshot {
  const source = listing as unknown as Record<string, unknown>;
  const snapshot: ListingSnapshot = {};
  for (const field of FIELDS) {
    const value = source[field];
    snapshot[field] = value === undefined ? null : value;
  }
  snapshot.price = Number(snapshot.price);
  return snapshot;
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function sameList(a: unknown, b: unknown): boolean {
  const sorted = (value: unknown) =>
    Array.isArray(value) ? [...value].map(String).sort() : [];
  return sameValue(sorted(a), sorted(b));
}

/** What differs between two snapshots, in a stable order. */
export function diffSnapshots(before: ListingSnapshot, after: ListingSnapshot): HistoryChange[] {
  const changes: HistoryChange[] = [];
  for (const field of VALUE_FIELDS) {
    if (!sameValue(before[field], after[field])) {
      changes.push({ field, from: before[field] ?? null, to: after[field] ?? null });
    }
  }
  for (const field of TEXT_FIELDS) {
    if (!sameValue(before[field], after[field])) changes.push({ field });
  }
  for (const field of LIST_FIELDS) {
    if (!sameList(before[field], after[field])) changes.push({ field });
  }
  return changes;
}
