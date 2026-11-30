import { INTL_LOCALES } from "@/i18n/locales";

const compact = new Intl.NumberFormat(INTL_LOCALES.fr, {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const full = new Intl.NumberFormat(INTL_LOCALES.fr, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const monthName = new Intl.DateTimeFormat(INTL_LOCALES.fr, { month: "short", timeZone: "UTC" });

/**
 * Revenue month by month: one bar per month (one colour, one measure), the
 * amount written above it, the month below; the current month is outlined.
 */
export function MonthlyRevenueChart({
  months,
  currentMonth,
}: {
  months: { month: string; revenue: number; sold: number }[];
  /** `YYYY-MM` to highlight, if it is in the series. */
  currentMonth?: string;
}) {
  const max = Math.max(...months.map((m) => m.revenue), 0);
  return (
    <ol className="chc-month-chart list-unstyled mb-0">
      {months.map((m) => {
        const [year, month] = m.month.split("-").map(Number);
        const name = monthName.format(Date.UTC(year, month - 1, 1)).replace(".", "");
        const height = max > 0 ? Math.max((m.revenue / max) * 100, m.revenue > 0 ? 3 : 0) : 0;
        return (
          <li key={m.month} className={m.month === currentMonth ? "is-current" : undefined}>
            <span className="chc-month-chart-value chc-num" aria-hidden="true">
              {m.revenue > 0 ? compact.format(m.revenue) : ""}
            </span>
            <span className="chc-month-chart-track" aria-hidden="true">
              <span className="chc-month-chart-bar" style={{ height: `${height}%` }} />
            </span>
            <span className="chc-month-chart-label">
              {/* Phone: the initial only (12 names don't fit), the name stays for screen readers. */}
              <span className="chc-month-chart-long">{name}</span>
              <span className="chc-month-chart-short" aria-hidden="true">
                {name.charAt(0).toUpperCase()}
              </span>
            </span>
            <span className="visually-hidden">
              {` : ${full.format(m.revenue)}, ${m.sold} véhicule${m.sold > 1 ? "s" : ""} vendu${m.sold > 1 ? "s" : ""}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
