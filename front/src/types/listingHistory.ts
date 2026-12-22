import type { ListingStatus } from "./listing";

export type HistoryAction = "created" | "updated" | "status" | "deleted";

export interface HistoryChange {
  field: string;
  from?: unknown;
  to?: unknown;
}

export interface HistoryEntry {
  id: string;
  action: HistoryAction;
  changes: HistoryChange[];
  /** ISO date. */
  createdAt: string;
  /** `null` once the administrator's account is deleted. */
  actor: { id: number; firstName: string; lastName: string } | null;
}

export type { ListingStatus };
