import { z } from "zod";
import { FUEL_TYPES, TRANSMISSIONS } from "../entities/vehicleTypes";
import { FRONT_LOCALES } from "./auth.dto";

const CURRENT_YEAR = new Date().getFullYear();
const price = z.number().positive().max(99_999_999.99);

/**
 * A saved search: the filters of the listings page (`GET /api/listings`),
 * every one optional, plus the language of the e-mails.
 */
export const createSearchAlertSchema = z
  .object({
    brandId: z.number().int().positive().nullable().optional(),
    modelId: z.number().int().positive().nullable().optional(),
    categoryId: z.number().int().positive().nullable().optional(),
    fuelType: z.enum(FUEL_TYPES).nullable().optional(),
    transmission: z.enum(TRANSMISSIONS).nullable().optional(),
    minPrice: price.nullable().optional(),
    maxPrice: price.nullable().optional(),
    minYear: z.number().int().min(1900).max(CURRENT_YEAR + 1).nullable().optional(),
    maxYear: z.number().int().min(1900).max(CURRENT_YEAR + 1).nullable().optional(),
    maxMileage: z.number().int().min(0).max(2_000_000).nullable().optional(),
    search: z.string().trim().max(100).nullable().optional(),
    locale: z.enum(FRONT_LOCALES).default("fr"),
  })
  .strict()
  .refine((v) => v.minPrice == null || v.maxPrice == null || v.minPrice <= v.maxPrice, {
    message: "minPrice must not be greater than maxPrice",
    path: ["maxPrice"],
  })
  .refine((v) => v.minYear == null || v.maxYear == null || v.minYear <= v.maxYear, {
    message: "minYear must not be greater than maxYear",
    path: ["maxYear"],
  });

export const searchAlertIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreateSearchAlertDto = z.infer<typeof createSearchAlertSchema>;
