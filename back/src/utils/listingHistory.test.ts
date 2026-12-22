import { describe, expect, it } from "vitest";
import { diffSnapshots, type ListingSnapshot } from "./listingHistory";

const base: ListingSnapshot = {
  title: "Mercedes GLC",
  price: 25000,
  mileage: 80000,
  description: "Bon état",
  equipment: ["gps", "leather_seats"],
  warrantyMonths: null,
};

describe("diffSnapshots", () => {
  it("keeps the old and new value of a scalar field", () => {
    const changes = diffSnapshots(base, { ...base, price: 23900 });
    expect(changes).toEqual([{ field: "price", from: 25000, to: 23900 }]);
  });

  it("reports changed text without its content", () => {
    const changes = diffSnapshots(base, { ...base, description: "Entretien complet" });
    expect(changes).toEqual([{ field: "description" }]);
  });

  it("ignores the order of a list but sees an added item", () => {
    expect(diffSnapshots(base, { ...base, equipment: ["leather_seats", "gps"] })).toEqual([]);
    expect(diffSnapshots(base, { ...base, equipment: ["gps", "leather_seats", "sunroof"] })).toEqual([
      { field: "equipment" },
    ]);
  });

  it("treats null and a missing value as the same", () => {
    expect(diffSnapshots(base, { ...base, warrantyMonths: undefined })).toEqual([]);
  });

  it("returns nothing when nothing changed", () => {
    expect(diffSnapshots(base, { ...base })).toEqual([]);
  });

  it("lists several changes in a stable order", () => {
    const changes = diffSnapshots(base, { ...base, mileage: 81000, price: 24000, warrantyMonths: 12 });
    expect(changes.map((change) => change.field)).toEqual(["price", "mileage", "warrantyMonths"]);
  });
});
