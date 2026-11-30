import { describe, expect, it } from "vitest";
import {
  STAGNANT_DAYS,
  estimatedMargin,
  financeSummary,
  type FinanceSale,
  type FinanceVehicle,
} from "./finance";

const vehicle = (over: Partial<FinanceVehicle>): FinanceVehicle => ({
  id: 1,
  reference: "STK-0001",
  label: "Audi A4",
  status: "sold",
  entryDate: "2026-01-10",
  listing: null,
  targetPrice: null,
  totals: { costPrice: 18_000, potentialMargin: null },
  daysInStock: 0,
  ...over,
});

const sale = (over: Partial<FinanceSale>): FinanceSale => ({
  id: 1,
  status: "paid",
  vatRegime: "margin",
  listing: null,
  stockVehicle: { id: 1 },
  buyer: { name: "Alice Martin" },
  lines: [{ description: "Audi A4 2.0 TDI" }],
  documents: [{ id: 1, kind: "invoice", number: "F-2026-0001", issuedAt: "2026-03-14T10:00:00.000Z", total: 22_840 }],
  totals: { due: 0 },
  ...over,
});

describe("estimatedMargin", () => {
  it("takes the VAT due on the margin out under the margin scheme", () => {
    // 22 840 − 18 000 = 4 840 gross; 21/121 of it (840) is VAT.
    expect(estimatedMargin(22_840, 18_000, "margin")).toBe(4_000);
  });

  it("charges no VAT on a loss under the margin scheme", () => {
    expect(estimatedMargin(17_000, 18_000, "margin")).toBe(-1_000);
  });

  it("compares the price without VAT with the cost under standard VAT", () => {
    expect(estimatedMargin(24_200, 18_000, "standard")).toBe(2_000);
  });

  it("is unknown without a cost price", () => {
    expect(estimatedMargin(24_200, null, "margin")).toBeNull();
  });
});

describe("financeSummary", () => {
  it("compares the current year with the same period of the previous one", () => {
    const lastYear = (id: number, issuedAt: string) =>
      sale({ id, stockVehicle: null, documents: [{ id, kind: "invoice", number: `F-2025-000${id}`, issuedAt, total: 1_000 }] });
    const sales = [lastYear(1, "2025-03-01T10:00:00.000Z"), lastYear(2, "2025-12-01T10:00:00.000Z")];
    expect(financeSummary(sales, [], 2026, "2026-06-30").previous.sold).toBe(1);
    // A past year is compared with the whole year before it.
    const past = financeSummary(sales, [], 2026, "2027-01-05");
    expect(past.previousToDate).toBe(false);
    expect(past.previous.sold).toBe(2);
  });

  it("adds up the invoices of the year, month by month, with margin and time to sell", () => {
    const summary = financeSummary(
      [
        sale({}),
        sale({
          id: 2,
          stockVehicle: null,
          listing: { id: 9 },
          documents: [
            { id: 2, kind: "order", number: "BC-2026-0001", issuedAt: "2026-03-01T10:00:00.000Z", total: 10_000 },
            { id: 3, kind: "invoice", number: "F-2026-0002", issuedAt: "2026-03-20T10:00:00.000Z", total: 10_000 },
          ],
        }),
        // Last year: compared, not counted.
        sale({ id: 3, stockVehicle: null, documents: [{ id: 4, kind: "invoice", number: "F-2025-0009", issuedAt: "2025-06-01T10:00:00.000Z", total: 5_000 }] }),
        // Not invoiced yet: only in what is still to be collected.
        sale({ id: 4, status: "ordered", stockVehicle: null, documents: [], totals: { due: 7_500 } }),
      ],
      [
        vehicle({}),
        // Found through the listing of sale 2, without cost price.
        vehicle({ id: 2, listing: { id: 9 }, entryDate: "2026-03-10", totals: { costPrice: null, potentialMargin: null } }),
      ],
      2026,
      "2026-11-19",
    );

    expect(summary.years).toEqual([2026, 2025]);
    expect(summary.totals).toMatchObject({ revenue: 32_840, sold: 2, margin: 4_000, withMargin: 1, averageMargin: 4_000 });
    // 63 days (10/01 → 14/03) and 10 days (10/03 → 20/03).
    expect(summary.totals.averageDaysToSell).toBe(36.5);
    expect(summary.previous).toMatchObject({ revenue: 5_000, sold: 1, withMargin: 0 });
    expect(summary.previousToDate).toBe(true);
    expect(summary.months[2]).toMatchObject({ month: "2026-03", revenue: 32_840, sold: 2 });
    expect(summary.months[0].sold).toBe(0);
    expect(summary.sales.map((s) => s.invoiceNumber)).toEqual(["F-2026-0002", "F-2026-0001"]);
    expect(summary.sales[0]).toMatchObject({ vehicleId: 2, costPrice: null, margin: null, daysToSell: 10 });
    expect(summary.receivable).toEqual({ count: 1, amount: 7_500 });
  });

  it("values the cars at the garage and flags those waiting too long", () => {
    const summary = financeSummary(
      [],
      [
        vehicle({ id: 1, status: "in_stock", daysInStock: STAGNANT_DAYS + 10, totals: { costPrice: 10_000, potentialMargin: 2_000 } }),
        vehicle({ id: 2, status: "preparation", daysInStock: 5, totals: { costPrice: 8_000.5, potentialMargin: 1_000 } }),
        vehicle({ id: 3, status: "incoming", daysInStock: STAGNANT_DAYS, totals: { costPrice: null, potentialMargin: null } }),
        vehicle({ id: 4, status: "sold", daysInStock: 200 }),
      ],
      2026,
      "2026-11-19",
    );
    expect(summary.stock).toMatchObject({ count: 3, value: 18_000.5, withoutCost: 1, potentialMargin: 3_000 });
    expect(summary.stock.stagnant.map((v) => v.id)).toEqual([1, 3]);
    expect(summary.years).toEqual([2026]);
    expect(summary.totals.averageMargin).toBeNull();
    expect(summary.totals.averageDaysToSell).toBeNull();
  });
});
