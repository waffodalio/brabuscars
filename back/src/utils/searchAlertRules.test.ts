import { describe, expect, it } from "vitest";
import { alertMatches, hasCriteria, sameCriteria, type AlertCriteria, type MatchableListing } from "./searchAlertRules";

const ANY: AlertCriteria = {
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
};

const BMW_X3: MatchableListing = {
  brandId: 1,
  modelId: 10,
  categoryId: 3,
  fuelType: "diesel",
  transmission: "automatic",
  price: 29_900,
  year: 2019,
  mileage: 85_000,
  title: "BMW X3 xDrive20d Pack M Sport",
};

describe("alertMatches", () => {
  it("matches any listing when no criterion is set", () => {
    expect(alertMatches(ANY, BMW_X3)).toBe(true);
  });

  it("checks brand, model, category, fuel and gearbox", () => {
    expect(alertMatches({ ...ANY, brandId: 1, modelId: 10, categoryId: 3 }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, brandId: 2 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, modelId: 11 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, categoryId: 4 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, fuelType: "petrol" }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, transmission: "manual" }, BMW_X3)).toBe(false);
  });

  it("a category criterion never matches a listing without category", () => {
    expect(alertMatches({ ...ANY, categoryId: 3 }, { ...BMW_X3, categoryId: null })).toBe(false);
  });

  it("treats price, year and mileage bounds as inclusive", () => {
    expect(alertMatches({ ...ANY, maxPrice: 29_900, minPrice: 29_900 }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, maxPrice: 29_899.99 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, minPrice: 30_000 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, minYear: 2019, maxYear: 2019 }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, minYear: 2020 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, maxYear: 2018 }, BMW_X3)).toBe(false);
    expect(alertMatches({ ...ANY, maxMileage: 85_000 }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, maxMileage: 84_999 }, BMW_X3)).toBe(false);
  });

  it("searches the free text in the title, ignoring case and accents", () => {
    expect(alertMatches({ ...ANY, search: "m sport" }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, search: "  XDRIVE " }, BMW_X3)).toBe(true);
    expect(alertMatches({ ...ANY, search: "élégance" }, { ...BMW_X3, title: "Peugeot 308 Elegance" })).toBe(true);
    expect(alertMatches({ ...ANY, search: "cabriolet" }, BMW_X3)).toBe(false);
  });
});

describe("sameCriteria", () => {
  it("compares every criterion", () => {
    expect(sameCriteria({ ...ANY, brandId: 1, maxPrice: 30_000 }, { ...ANY, brandId: 1, maxPrice: 30_000 })).toBe(true);
    expect(sameCriteria({ ...ANY, brandId: 1 }, { ...ANY, brandId: 1, maxPrice: 30_000 })).toBe(false);
    expect(sameCriteria(ANY, ANY)).toBe(true);
  });

  it("compares the free text without case or accents", () => {
    expect(sameCriteria({ ...ANY, search: "Élégance" }, { ...ANY, search: "elegance " })).toBe(true);
  });
});

describe("hasCriteria", () => {
  it("refuses an alert without any criterion (it would announce every car)", () => {
    expect(hasCriteria(ANY)).toBe(false);
    expect(hasCriteria({ ...ANY, search: "   " })).toBe(false);
  });

  it("accepts a single criterion, whatever it is", () => {
    expect(hasCriteria({ ...ANY, brandId: 1 })).toBe(true);
    expect(hasCriteria({ ...ANY, maxPrice: 30_000 })).toBe(true);
    expect(hasCriteria({ ...ANY, search: "porsche" })).toBe(true);
  });
});
