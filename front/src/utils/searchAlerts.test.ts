import { describe, expect, it } from "vitest";
import { en, fr } from "@/i18n/dictionaries";
import type { SearchAlert } from "@/types/searchAlert";
import { EMPTY_FILTERS } from "./listingFilters";
import { criteriaFromFilters, describeAlert, hasCriteria } from "./searchAlerts";

const ALERT: SearchAlert = {
  id: 1,
  brandId: null,
  modelId: null,
  categoryId: null,
  fuelType: null,
  transmission: null,
  minPrice: null,
  maxPrice: null,
  minYear: null,
  maxYear: null,
  maxMileage: null,
  search: null,
  brand: null,
  model: null,
  category: null,
  locale: "fr",
  lastNotifiedAt: null,
  createdAt: "2026-11-19T10:00:00.000Z",
};

const spaces = (text: string) => text.replace(/\s/g, " ");

describe("criteriaFromFilters", () => {
  it("keeps the filled filters as numbers and drops the sort", () => {
    expect(
      criteriaFromFilters({
        ...EMPTY_FILTERS,
        brandId: "3",
        fuelType: "diesel",
        maxPrice: "30000",
        minYear: "2018",
        search: "  m sport ",
        sort: "price_asc",
      }),
    ).toEqual({
      brandId: 3,
      modelId: null,
      categoryId: null,
      fuelType: "diesel",
      transmission: null,
      minPrice: null,
      maxPrice: 30000,
      minYear: 2018,
      maxYear: null,
      maxMileage: null,
      search: "m sport",
    });
  });

  it("gives an alert without criterion for empty filters, ignoring junk numbers", () => {
    const criteria = criteriaFromFilters({ ...EMPTY_FILTERS, maxPrice: "abc" });
    expect(Object.values(criteria).every((value) => value === null)).toBe(true);
  });
});

describe("describeAlert", () => {
  it("is empty for an alert without criterion", () => {
    expect(describeAlert(ALERT, fr, "fr")).toEqual([]);
  });

  it("names the vehicle, the options and the bounds", () => {
    const parts = describeAlert(
      {
        ...ALERT,
        brand: { id: 1, name: "BMW" },
        model: { id: 2, name: "X3" },
        category: { id: 3, name: "SUV" },
        fuelType: "diesel",
        transmission: "automatic",
        maxPrice: 30000,
        minYear: 2018,
        maxMileage: 100000,
        search: "m sport",
      },
      fr,
      "fr",
    ).map(spaces);
    expect(parts).toEqual([
      "BMW X3",
      "SUV",
      "Diesel",
      "Automatique",
      "jusqu'à 30 000 €",
      "dès 2018",
      "≤ 100 000 km",
      "“m sport”",
    ]);
  });

  it("writes ranges when both bounds are set, in the page's language", () => {
    const parts = describeAlert(
      { ...ALERT, minPrice: 10000, maxPrice: 20000, minYear: 2020, maxYear: 2020 },
      en,
      "en",
    );
    expect(parts).toEqual(["€10,000 – €20,000", "2020"]);
  });
});

describe("hasCriteria", () => {
  it("is false for empty filters and true as soon as one criterion is chosen", () => {
    expect(hasCriteria(criteriaFromFilters(EMPTY_FILTERS))).toBe(false);
    expect(hasCriteria(criteriaFromFilters({ ...EMPTY_FILTERS, sort: "price_asc" }))).toBe(false);
    expect(hasCriteria(criteriaFromFilters({ ...EMPTY_FILTERS, maxMileage: "100000" }))).toBe(true);
    expect(hasCriteria(criteriaFromFilters({ ...EMPTY_FILTERS, search: "porsche" }))).toBe(true);
  });
});
