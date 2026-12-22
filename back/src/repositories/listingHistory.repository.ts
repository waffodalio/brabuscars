import { AppDataSource } from "../config/data-source";
import { ListingHistory } from "../entities/ListingHistory";

/** Data access for {@link ListingHistory}. */
export const listingHistoryRepository = AppDataSource.getRepository(ListingHistory).extend({
  /** Newest first, with the author's name (admins only see this). */
  findForListing(listingId: number, limit = 100): Promise<ListingHistory[]> {
    return this.find({
      where: { listingId },
      relations: { actor: true },
      order: { createdAt: "DESC", id: "DESC" },
      take: limit,
    });
  },
});
