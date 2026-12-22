import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "./User";
import type { HistoryAction, HistoryChange } from "../utils/listingHistory";

/**
 * What an administrator did to a listing, and what changed. The title is a
 * copy, so the row stays readable after the listing is deleted
 * (`listingId` → NULL); same for a deleted author (`actorId` → NULL).
 */
@Entity("listing_history")
export class ListingHistory {
  /** BIGINT: returned as a string by the driver. */
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true })
  id!: string;

  @Column({ name: "listing_id", type: "int", nullable: true })
  listingId!: number | null;

  @Column({ name: "listing_title", type: "varchar", length: 255 })
  listingTitle!: string;

  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "actor_id" })
  actor!: User | null;

  @Column({ name: "actor_id", type: "int", nullable: true })
  actorId!: number | null;

  @Column({ type: "enum", enum: ["created", "updated", "status", "deleted"] })
  action!: HistoryAction;

  @Column({ type: "json", nullable: true })
  changes!: HistoryChange[] | null;

  @CreateDateColumn({ name: "created_at", type: "datetime" })
  createdAt!: Date;
}
