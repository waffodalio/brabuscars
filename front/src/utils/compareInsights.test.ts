import { describe, expect, it } from "vitest";
import type { Listing } from "@/types/listing";
import {
  ageYears,
  bestIndex,
  differs,
  equipmentRows,
  idsFromParam,
  kmPerYear,
  overallWinner,
  priceGap,
  winsByCar,
} from "./compareInsights";

const car = (overrides: Partial<Listing>): Listing =>
  ({ id: 1, price: 10_000, year: 2020, mileage: 60_000, power: 100, equipment: [], ...overrides }) as Listing;

const TODAY = new Date("2026-11-23T12:00:00Z");

describe("bestIndex", () => {
  const price = { pick: "min" as const, of: (l: Listing) => l.price };
  it("finds the single best car", () => {
    expect(bestIndex([car({ price: 9_000 }), car({ price: 8_000 })], price)).toBe(1);
  });
  it("gives no winner on a tie, a single car or unknown values", () => {
    expect(bestIndex([car({ price: 8_000 }), car({ price: 8_000 })], price)).toBe(-1);
    expect(bestIndex([car({})], price)).toBe(-1);
    const power = { pick: "max" as const, of: (l: Listing) => l.power };
    expect(bestIndex([car({ power: null }), car({ power: 90 })], power)).toBe(-1);
  });
});

describe("ageYears / kmPerYear", () => {
  it("counts the years of use, a car of this year as one", () => {
    expect(ageYears(car({ year: 2020 }), TODAY)).toBe(6);
    expect(ageYears(car({ year: 2027 }), TODAY)).toBe(0);
    expect(kmPerYear(car({ year: 2020, mileage: 60_000 }), TODAY)).toBe(10_000);
    expect(kmPerYear(car({ year: 2026, mileage: 8_000 }), TODAY)).toBe(8_000);
  });
});

describe("priceGap", () => {
  it("is the difference with the cheapest car", () => {
    const cars = [car({ price: 12_000 }), car({ price: 9_500 })];
    expect(priceGap(cars[0], cars)).toBe(2_500);
    expect(priceGap(cars[1], cars)).toBe(0);
  });
});

describe("winsByCar / overallWinner", () => {
  const rules = {
    price: { pick: "min" as const, of: (l: Listing) => l.price },
    year: { pick: "max" as const, of: (l: Listing) => l.year },
    mileage: { pick: "min" as const, of: (l: Listing) => l.mileage },
  };
  it("lists each car's wins and names the car winning most", () => {
    const wins = winsByCar(
      [car({ price: 9_000, year: 2019, mileage: 50_000 }), car({ price: 11_000, year: 2021, mileage: 80_000 })],
      rules,
    );
    expect(wins).toEqual([["price", "mileage"], ["year"]]);
    expect(overallWinner(wins)).toBe(0);
  });
  it("names no winner on a tie or when nothing is won", () => {
    expect(overallWinner([["price"], ["year"]])).toBe(-1);
    expect(overallWinner([[], []])).toBe(-1);
  });
});

describe("differs", () => {
  it("compares values, lists included", () => {
    expect(differs([1, 1, 1])).toBe(false);
    expect(differs([1, 2])).toBe(true);
    expect(differs([null, undefined])).toBe(false);
    expect(differs([["gps"], ["gps"]])).toBe(false);
  });
});

describe("equipmentRows", () => {
  it("keeps the items at least one car has, by group in the usual order", () => {
    expect(equipmentRows([car({ equipment: ["towBar", "gps"] }), car({ equipment: ["rearCamera", "gps"] })])).toEqual([
      { group: "multimedia", items: ["gps"] },
      { group: "safety", items: ["rearCamera"] },
      { group: "exterior", items: ["towBar"] },
    ]);
  });
});

describe("idsFromParam", () => {
  it("keeps valid unique ids, at most the limit", () => {
    expect(idsFromParam("3, 7,x,7,-1,12,15", 3)).toEqual([3, 7, 12]);
    expect(idsFromParam(null, 3)).toEqual([]);
  });
});
