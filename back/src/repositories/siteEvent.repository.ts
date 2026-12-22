import { LessThan } from "typeorm";
import { AppDataSource } from "../config/data-source";
import { SiteEvent } from "../entities/SiteEvent";

/** Data access for {@link SiteEvent}. */
export const siteEventRepository = AppDataSource.getRepository(SiteEvent).extend({
  /** Number of each action over the period, most frequent first. */
  async countByName(since: Date): Promise<{ name: string; count: number }[]> {
    const rows = await this.createQueryBuilder("e")
      .select("e.name", "name")
      .addSelect("COUNT(*)", "count")
      .where("e.created_at >= :since", { since })
      .groupBy("e.name")
      .orderBy("count", "DESC")
      .getRawMany<{ name: string; count: string }>();
    return rows.map((row) => ({ name: row.name, count: Number(row.count) }));
  },

  /** Number of actions per listing over the period. */
  async countByListing(since: Date, listingIds: number[]): Promise<Map<number, number>> {
    if (listingIds.length === 0) return new Map();
    const rows = await this.createQueryBuilder("e")
      .select("e.listing_id", "listingId")
      .addSelect("COUNT(*)", "count")
      .where("e.created_at >= :since AND e.listing_id IN (:...listingIds)", { since, listingIds })
      .groupBy("e.listing_id")
      .getRawMany<{ listingId: number; count: string }>();
    return new Map(rows.map((row) => [Number(row.listingId), Number(row.count)]));
  },

  /** Deletes events older than `date` (13-month retention); returns how many. */
  async purgeBefore(date: Date): Promise<number> {
    const result = await this.delete({ createdAt: LessThan(date) });
    return result.affected ?? 0;
  },
});
