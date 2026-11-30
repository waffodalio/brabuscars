import { AppDataSource } from "../config/data-source";
import { SearchAlert } from "../entities/SearchAlert";
import { SearchAlertNotification } from "../entities/SearchAlertNotification";

/** Data-access layer for {@link SearchAlert} (always scoped to one user, except matching). */
export const searchAlertRepository = AppDataSource.getRepository(SearchAlert).extend({
  findByUser(userId: number): Promise<SearchAlert[]> {
    return this.find({
      where: { userId },
      relations: { brand: true, model: true, category: true },
      order: { createdAt: "DESC" },
    });
  },

  /** Every alert with its owner — matched in memory against one new listing. */
  findAllWithUser(): Promise<SearchAlert[]> {
    return this.find({ relations: { user: true } });
  },
});

/** Listings already announced for an alert. */
export const searchAlertNotificationRepository = AppDataSource.getRepository(SearchAlertNotification).extend({
  /**
   * Records the announcements; a row inserted meanwhile by a concurrent call
   * is ignored, so a listing is never announced twice for the same alert.
   * Returns the alerts that were actually recorded by this call.
   */
  async record(listingId: number, alertIds: number[]): Promise<number[]> {
    const recorded: number[] = [];
    for (const alertId of alertIds) {
      const result = await this.createQueryBuilder()
        .insert()
        .values({ alertId, listingId })
        .orIgnore()
        .execute();
      // MariaDB reports 0 affected rows for an ignored duplicate.
      const affected = (result.raw as { affectedRows?: number } | undefined)?.affectedRows ?? 1;
      if (affected > 0) recorded.push(alertId);
    }
    return recorded;
  },
});
