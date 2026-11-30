import type { FuelType, Transmission } from "./vehicle";

/** Filters of the listings page saved as an alert (null = any). */
export interface SearchAlertCriteria {
  brandId: number | null;
  modelId: number | null;
  categoryId: number | null;
  fuelType: FuelType | null;
  transmission: Transmission | null;
  minPrice: number | null;
  maxPrice: number | null;
  minYear: number | null;
  maxYear: number | null;
  maxMileage: number | null;
  search: string | null;
}

/** `GET /api/alerts` item. */
export interface SearchAlert extends SearchAlertCriteria {
  id: number;
  brand: { id: number; name: string } | null;
  model: { id: number; name: string } | null;
  category: { id: number; name: string } | null;
  locale: string;
  lastNotifiedAt: string | null;
  createdAt: string;
}
