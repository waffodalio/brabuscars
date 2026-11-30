import type { Dictionary } from "@/i18n/dictionaries";
import { INTL_LOCALES, type Locale } from "@/i18n/locales";
import type { SearchAlert, SearchAlertCriteria } from "@/types/searchAlert";
import type { FuelType, Transmission } from "@/types/vehicle";
import type { FilterForm } from "./listingFilters";

/** Most alerts one account may keep (same limit as the API). */
export const MAX_SEARCH_ALERTS = 10;

const num = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

/** The applied filters of the listings page → the criteria of a new alert (the sort is not one). */
export function criteriaFromFilters(form: FilterForm): SearchAlertCriteria {
  return {
    brandId: num(form.brandId),
    modelId: num(form.modelId),
    categoryId: num(form.categoryId),
    fuelType: (form.fuelType || null) as FuelType | null,
    transmission: (form.transmission || null) as Transmission | null,
    minPrice: num(form.minPrice),
    maxPrice: num(form.maxPrice),
    minYear: num(form.minYear),
    maxYear: num(form.maxYear),
    maxMileage: num(form.maxMileage),
    search: form.search.trim() || null,
  };
}

/** At least one criterion is set (the API refuses an alert that would announce every car). */
export function hasCriteria(criteria: SearchAlertCriteria): boolean {
  return Object.values(criteria).some((value) => value !== null && value !== "");
}

/**
 * The alert in words, criterion by criterion: « BMW X3 », « Diesel »,
 * « jusqu'à 30 000 € », « dès 2018 », « ≤ 100 000 km », « “m sport” ».
 * Empty when the alert has no criterion (every new car).
 */
export function describeAlert(alert: SearchAlert, t: Dictionary, locale: Locale): string[] {
  const intl = INTL_LOCALES[locale];
  const euros = (value: number) =>
    new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
  const parts: string[] = [];

  const vehicle = [alert.brand?.name, alert.model?.name].filter(Boolean).join(" ");
  if (vehicle) parts.push(vehicle);
  if (alert.category) parts.push(alert.category.name);
  if (alert.fuelType) parts.push(t.vehicle.fuelType[alert.fuelType]);
  if (alert.transmission) parts.push(t.vehicle.transmission[alert.transmission]);

  if (alert.minPrice !== null && alert.maxPrice !== null) {
    parts.push(`${euros(alert.minPrice)} – ${euros(alert.maxPrice)}`);
  } else if (alert.maxPrice !== null) {
    parts.push(t.alerts.priceUpTo(euros(alert.maxPrice)));
  } else if (alert.minPrice !== null) {
    parts.push(t.alerts.priceFrom(euros(alert.minPrice)));
  }

  if (alert.minYear !== null && alert.maxYear !== null) {
    parts.push(alert.minYear === alert.maxYear ? String(alert.minYear) : `${alert.minYear} – ${alert.maxYear}`);
  } else if (alert.minYear !== null) {
    parts.push(t.alerts.yearFrom(alert.minYear));
  } else if (alert.maxYear !== null) {
    parts.push(t.alerts.yearUpTo(alert.maxYear));
  }

  if (alert.maxMileage !== null) {
    parts.push(t.alerts.mileageUpTo(new Intl.NumberFormat(intl).format(alert.maxMileage)));
  }
  if (alert.search) parts.push(`“${alert.search}”`);
  return parts;
}
