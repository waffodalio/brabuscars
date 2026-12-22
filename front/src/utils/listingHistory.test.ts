import { describe, expect, it } from "vitest";
import { describeChange, describeEntry } from "./listingHistory";
import type { HistoryEntry } from "@/types/listingHistory";

const entry = (partial: Partial<HistoryEntry>): HistoryEntry => ({
  id: "1",
  action: "updated",
  changes: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  actor: null,
  ...partial,
});

describe("describeChange", () => {
  it("shows the old and new status by name", () => {
    expect(describeChange({ field: "status", from: "draft", to: "published" })).toBe(
      "Statut : Brouillon → Publiée",
    );
  });

  it("shows a price change", () => {
    expect(describeChange({ field: "price", from: 25000, to: 23900 })).toMatch(/Prix : .*25.*000.* → .*23.*900/);
  });

  it("only says that a text changed", () => {
    expect(describeChange({ field: "description" })).toBe("Description : mis à jour");
  });
});

describe("describeEntry", () => {
  it("names a creation", () => {
    expect(describeEntry(entry({ action: "created" })).title).toBe("Annonce créée");
  });

  it("flags a save with nothing changed", () => {
    expect(describeEntry(entry({})).title).toBe("Annonce enregistrée sans changement");
  });
});
