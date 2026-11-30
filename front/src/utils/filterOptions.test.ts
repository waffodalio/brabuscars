import { describe, expect, it } from "vitest";
import { FIRST_FILTER_YEAR, MILEAGE_OPTIONS, PRICE_OPTIONS, withCurrentValue, yearOptions } from "./filterOptions";

describe("yearOptions", () => {
  it("goes from next year down to the first year offered", () => {
    const years = yearOptions(new Date("2026-11-23T12:00:00Z"));
    expect(years[0]).toBe(2027);
    expect(years.at(-1)).toBe(FIRST_FILTER_YEAR);
    expect(years).toHaveLength(2027 - FIRST_FILTER_YEAR + 1);
  });
});

describe.each([
  ["PRICE_OPTIONS", PRICE_OPTIONS],
  ["MILEAGE_OPTIONS", MILEAGE_OPTIONS],
])("%s", (_name, options) => {
  it("is strictly increasing", () => {
    expect(options.every((value, i) => i === 0 || value > options[i - 1])).toBe(true);
  });
});

describe("withCurrentValue", () => {
  it("keeps the list as is for an empty, junk or listed value", () => {
    expect(withCurrentValue([1, 2, 3], "")).toEqual([1, 2, 3]);
    expect(withCurrentValue([1, 2, 3], "abc")).toEqual([1, 2, 3]);
    expect(withCurrentValue([1, 2, 3], "2")).toEqual([1, 2, 3]);
  });

  it("inserts an unlisted value in the list's order", () => {
    expect(withCurrentValue([10_000, 30_000], "29900")).toEqual([10_000, 29_900, 30_000]);
    expect(withCurrentValue([2020, 2018], "2019")).toEqual([2020, 2019, 2018]);
    expect(withCurrentValue([2020, 2018], "1965")).toEqual([2020, 2018, 1965]);
  });
});
