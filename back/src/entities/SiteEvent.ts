import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

/**
 * One action of a visitor who accepted the audience-measurement cookie (call,
 * share…). `visitorId` is that cookie's random UUID — never linked to an
 * account. `listingId` is set to NULL when the listing is deleted.
 */
@Entity("site_event")
export class SiteEvent {
  /** BIGINT: returned as a string by the driver. */
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true })
  id!: string;

  @Column({ name: "visitor_id", type: "char", length: 36 })
  visitorId!: string;

  @Column({ type: "varchar", length: 32 })
  name!: string;

  @Column({ name: "listing_id", type: "int", nullable: true })
  listingId!: number | null;

  @CreateDateColumn({ name: "created_at", type: "datetime" })
  createdAt!: Date;
}
