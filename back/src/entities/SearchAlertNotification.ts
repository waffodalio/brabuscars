import { CreateDateColumn, Entity, PrimaryColumn } from "typeorm";

/**
 * A listing already announced for an alert (migration 014): never sent
 * twice, even if the listing is taken offline and published again.
 */
@Entity("search_alert_notification")
export class SearchAlertNotification {
  @PrimaryColumn({ name: "alert_id", type: "int" })
  alertId!: number;

  @PrimaryColumn({ name: "listing_id", type: "int" })
  listingId!: number;

  @CreateDateColumn({ name: "sent_at", type: "datetime" })
  sentAt!: Date;
}
