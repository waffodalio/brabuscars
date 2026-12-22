import type { ListingHistory } from "../entities/ListingHistory";
import { listingHistoryRepository } from "../repositories/listingHistory.repository";
import type { HistoryAction, HistoryChange } from "../utils/listingHistory";

export interface HistoryEntry {
  id: string;
  action: HistoryAction;
  changes: HistoryChange[];
  createdAt: string;
  actor: { id: number; firstName: string; lastName: string } | null;
}

function toEntry(row: ListingHistory): HistoryEntry {
  return {
    id: row.id,
    action: row.action,
    changes: row.changes ?? [],
    createdAt: row.createdAt.toISOString(),
    actor: row.actor
      ? { id: row.actor.id, firstName: row.actor.firstName, lastName: row.actor.lastName }
      : null,
  };
}

/**
 * The history of a listing: who did what, and what changed. Recording is
 * best-effort — a failure is logged and never blocks the change itself.
 */
export const listingHistoryService = {
  async record(entry: {
    listingId: number | null;
    title: string;
    actorId: number | null;
    action: HistoryAction;
    changes?: HistoryChange[];
  }): Promise<void> {
    try {
      await listingHistoryRepository.save(
        listingHistoryRepository.create({
          listingId: entry.listingId,
          listingTitle: entry.title.slice(0, 255),
          actorId: entry.actorId,
          action: entry.action,
          changes: entry.changes && entry.changes.length > 0 ? entry.changes : null,
        }),
      );
    } catch (err) {
      console.error("[history] could not record a listing change", err);
    }
  },

  async listFor(listingId: number): Promise<HistoryEntry[]> {
    return (await listingHistoryRepository.findForListing(listingId)).map(toEntry);
  },
};
