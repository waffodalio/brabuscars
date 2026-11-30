import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { decimalTransformer } from "../utils/decimalTransformer";
import { Brand } from "./Brand";
import { CarModel } from "./CarModel";
import { Category } from "./Category";
import { User } from "./User";
import { FUEL_TYPES, TRANSMISSIONS, type FuelType, type Transmission } from "./vehicleTypes";

/**
 * A customer's saved search (migration 014): the filters of the listings
 * page. When a matching listing is published, the customer gets an e-mail.
 * Every criterion is optional (null = any).
 */
@Entity("search_alert")
export class SearchAlert {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ name: "user_id", type: "int" })
  userId!: number;

  @ManyToOne(() => Brand, { nullable: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "brand_id" })
  brand!: Brand | null;

  @Column({ name: "brand_id", type: "int", nullable: true })
  brandId!: number | null;

  @ManyToOne(() => CarModel, { nullable: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "model_id" })
  model!: CarModel | null;

  @Column({ name: "model_id", type: "int", nullable: true })
  modelId!: number | null;

  @ManyToOne(() => Category, { nullable: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "category_id" })
  category!: Category | null;

  @Column({ name: "category_id", type: "int", nullable: true })
  categoryId!: number | null;

  @Column({ name: "fuel_type", type: "enum", enum: [...FUEL_TYPES], nullable: true })
  fuelType!: FuelType | null;

  @Column({ type: "enum", enum: [...TRANSMISSIONS], nullable: true })
  transmission!: Transmission | null;

  @Column({ name: "min_price", type: "decimal", precision: 10, scale: 2, nullable: true, transformer: decimalTransformer })
  minPrice!: number | null;

  @Column({ name: "max_price", type: "decimal", precision: 10, scale: 2, nullable: true, transformer: decimalTransformer })
  maxPrice!: number | null;

  @Column({ name: "min_year", type: "smallint", unsigned: true, nullable: true })
  minYear!: number | null;

  @Column({ name: "max_year", type: "smallint", unsigned: true, nullable: true })
  maxYear!: number | null;

  @Column({ name: "max_mileage", type: "int", unsigned: true, nullable: true })
  maxMileage!: number | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  search!: string | null;

  /** Language of the e-mails (the one the alert was created in). */
  @Column({ type: "varchar", length: 5, default: "fr" })
  locale!: string;

  @Column({ name: "last_notified_at", type: "datetime", nullable: true })
  lastNotifiedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "datetime" })
  createdAt!: Date;
}
