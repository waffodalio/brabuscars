import type { VatRegime } from "@/types/sale";
import type { StockStatus } from "@/types/stock";
import { documentMonth, documentYear } from "./saleLabels";

/** A car at the garage for this long is flagged « à relancer ». */
export const STAGNANT_DAYS = 60;

const STANDARD_VAT_RATE = 0.21;
const IN_GARAGE: StockStatus[] = ["incoming", "in_stock", "preparation"];
const DAY_MS = 86_400_000;
const cents = (euros: number) => Math.round(euros * 100);

/** What the summary needs from a sale file (`GET /sales`). */
export interface FinanceSale {
  id: number;
  status: "draft" | "ordered" | "paid";
  vatRegime: VatRegime;
  listing: { id: number } | null;
  stockVehicle: { id: number } | null;
  buyer: { name: string };
  lines: { description: string }[];
  documents: { id: number; kind: "order" | "invoice"; number: string; issuedAt: string; total: number }[];
  totals: { due: number };
}

/** What the summary needs from a garage-register car (`GET /stock`). */
export interface FinanceVehicle {
  id: number;
  reference: string;
  label: string;
  status: StockStatus;
  entryDate: string;
  listing: { id: number } | null;
  targetPrice: number | null;
  totals: { costPrice: number | null; potentialMargin: number | null };
  daysInStock: number;
}

/**
 * Estimated margin of a sale, VAT excluded, in euros (null without a cost price):
 * - margin scheme (second-hand cars): VAT is due on the margin itself, so
 *   21/121 of the gross margin goes to the State;
 * - standard VAT: the price is VAT included and the purchase VAT is recovered,
 *   so the net price is compared with the cost.
 */
export function estimatedMargin(revenue: number, costPrice: number | null, regime: VatRegime): number | null {
  if (costPrice === null) return null;
  if (regime === "standard") {
    return (Math.round(cents(revenue) / (1 + STANDARD_VAT_RATE)) - cents(costPrice)) / 100;
  }
  const gross = cents(revenue) - cents(costPrice);
  const vat = gross > 0 ? Math.round((gross * STANDARD_VAT_RATE) / (1 + STANDARD_VAT_RATE)) : 0;
  return (gross - vat) / 100;
}

/** `YYYY-MM-DD` of an ISO timestamp, in Brussels time. */
function brusselsDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(iso));
}

const daysBetween = (from: string, to: string) =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS));

export interface SoldVehicle {
  saleId: number;
  invoiceNumber: string;
  issuedAt: string;
  label: string;
  buyerName: string;
  vatRegime: VatRegime;
  revenue: number;
  costPrice: number | null;
  margin: number | null;
  /** Garage entry → invoice; null when the car is not in the register. */
  daysToSell: number | null;
  vehicleId: number | null;
}

export interface PeriodTotals {
  revenue: number;
  sold: number;
  /** Sum of the known margins. */
  margin: number;
  /** Sales whose margin is known (cost price recorded). */
  withMargin: number;
}

export interface FinanceSummary {
  year: number;
  /** Years with invoices, plus the current one, most recent first. */
  years: number[];
  totals: PeriodTotals & { averageMargin: number | null; averageDaysToSell: number | null };
  /** The year before — up to the same day when `year` is the current one, so both cover the same period. */
  previous: PeriodTotals;
  /** True when `previous` stops at today's date (current year in progress). */
  previousToDate: boolean;
  months: (PeriodTotals & { month: string })[];
  sales: SoldVehicle[];
  stock: {
    count: number;
    /** Cost price of the cars at the garage (those with a known purchase price). */
    value: number;
    withoutCost: number;
    potentialMargin: number;
    stagnant: FinanceVehicle[];
  };
  /** Purchase orders waiting for their balance. */
  receivable: { count: number; amount: number };
}

const emptyTotals = (): PeriodTotals => ({ revenue: 0, sold: 0, margin: 0, withMargin: 0 });

function add(totals: PeriodTotals, sale: SoldVehicle): void {
  totals.revenue = (cents(totals.revenue) + cents(sale.revenue)) / 100;
  totals.sold += 1;
  if (sale.margin !== null) {
    totals.margin = (cents(totals.margin) + cents(sale.margin)) / 100;
    totals.withMargin += 1;
  }
}

/** Every invoiced sale, with its car (from the sale file, else from its listing). */
export function soldVehicles(sales: FinanceSale[], vehicles: FinanceVehicle[]): SoldVehicle[] {
  return sales
    .flatMap((sale) => {
      const invoice = sale.documents.find((document) => document.kind === "invoice");
      if (!invoice) return [];
      const vehicle =
        vehicles.find((v) => v.id === sale.stockVehicle?.id) ??
        (sale.listing ? vehicles.find((v) => v.listing?.id === sale.listing?.id) : undefined);
      const costPrice = vehicle?.totals.costPrice ?? null;
      return [
        {
          saleId: sale.id,
          invoiceNumber: invoice.number,
          issuedAt: invoice.issuedAt,
          label: sale.lines[0]?.description ?? vehicle?.label ?? "—",
          buyerName: sale.buyer.name,
          vatRegime: sale.vatRegime,
          revenue: invoice.total,
          costPrice,
          margin: estimatedMargin(invoice.total, costPrice, sale.vatRegime),
          daysToSell: vehicle ? daysBetween(vehicle.entryDate, brusselsDay(invoice.issuedAt)) : null,
          vehicleId: vehicle?.id ?? null,
        },
      ];
    })
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

/**
 * The dealership's figures for one calendar year (Brussels time): revenue
 * from the invoices, estimated margins, time to sell, month by month; plus
 * the current stock (its value, cars waiting too long) and what is still to
 * be collected on purchase orders. `today` is `YYYY-MM-DD` (Brussels).
 */
export function financeSummary(
  sales: FinanceSale[],
  vehicles: FinanceVehicle[],
  year: number,
  today: string,
): FinanceSummary {
  const currentYear = Number(today.slice(0, 4));
  const previousToDate = year === currentYear;
  const sold = soldVehicles(sales, vehicles);
  const ofYear = sold.filter((sale) => documentYear(sale.issuedAt) === year);

  const totals = emptyTotals();
  const previous = emptyTotals();
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `${year}-${String(i + 1).padStart(2, "0")}`,
    ...emptyTotals(),
  }));
  for (const sale of ofYear) {
    add(totals, sale);
    const month = months.find((item) => item.month === documentMonth(sale.issuedAt));
    if (month) add(month, sale);
  }
  for (const sale of sold) {
    if (documentYear(sale.issuedAt) !== year - 1) continue;
    if (previousToDate && brusselsDay(sale.issuedAt).slice(5) > today.slice(5)) continue;
    add(previous, sale);
  }

  const timed = ofYear.filter((sale) => sale.daysToSell !== null);
  const inGarage = vehicles.filter((vehicle) => IN_GARAGE.includes(vehicle.status));
  const open = sales.filter((sale) => sale.status === "ordered");

  return {
    year,
    years: [...new Set([currentYear, ...sold.map((sale) => documentYear(sale.issuedAt))])].sort((a, b) => b - a),
    totals: {
      ...totals,
      averageMargin: totals.withMargin > 0 ? Math.round((totals.margin / totals.withMargin) * 100) / 100 : null,
      averageDaysToSell:
        timed.length > 0 ? timed.reduce((sum, sale) => sum + (sale.daysToSell ?? 0), 0) / timed.length : null,
    },
    previous,
    previousToDate,
    months,
    sales: ofYear,
    stock: {
      count: inGarage.length,
      value: inGarage.reduce((sum, v) => sum + cents(v.totals.costPrice ?? 0), 0) / 100,
      withoutCost: inGarage.filter((v) => v.totals.costPrice === null).length,
      potentialMargin: inGarage.reduce((sum, v) => sum + cents(v.totals.potentialMargin ?? 0), 0) / 100,
      stagnant: inGarage
        .filter((vehicle) => vehicle.daysInStock >= STAGNANT_DAYS)
        .sort((a, b) => b.daysInStock - a.daysInStock),
    },
    receivable: {
      count: open.length,
      amount: open.reduce((sum, sale) => sum + cents(sale.totals.due), 0) / 100,
    },
  };
}
