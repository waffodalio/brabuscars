"use client";

import { useState } from "react";
import Link from "next/link";
import Alert from "react-bootstrap/Alert";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import Table from "react-bootstrap/Table";
import { ErrorAlert } from "@/components/ErrorAlert";
import { ADMIN_ICONS } from "@/components/admin/AdminIcon";
import { MonthlyRevenueChart } from "@/components/admin/MonthlyRevenueChart";
import { DocumentChip } from "@/components/admin/SaleChips";
import { StatTile } from "@/components/admin/stats/StatTile";
import { useLanguage } from "@/context/LanguageContext";
import { useAsync } from "@/hooks/useAsync";
import { INTL_LOCALES } from "@/i18n/locales";
import { saleService } from "@/services/saleService";
import { stockService } from "@/services/stockService";
import { durationDays } from "@/utils/dayCount";
import { STAGNANT_DAYS, financeSummary } from "@/utils/finance";
import { formatEuros } from "@/utils/saleLabels";

const euros = new Intl.NumberFormat(INTL_LOCALES.fr, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat(INTL_LOCALES.fr, { dateStyle: "short", timeZone: "Europe/Brussels" });

/** Today (`YYYY-MM-DD`) at the dealership. */
const brusselsToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Margin in the dealership's colours: green when positive, red when the car sold at a loss. */
function Margin({ value }: { value: number | null }) {
  if (value === null) return <span className="text-secondary">—</span>;
  return <span className={value < 0 ? "text-danger-emphasis" : "text-success-emphasis"}>{euros.format(value)}</span>;
}

/**
 * Back-office finances: revenue and estimated margins from the invoices, the
 * time it takes to sell a car, month by month for a year; the value of the
 * stock, the cars waiting too long and what purchase orders still owe.
 * Computed in the browser from the sale files and the garage register.
 */
export default function AdminFinancesPage() {
  const { withLocale } = useLanguage();
  const today = brusselsToday();
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const state = useAsync(async () => {
    const [sales, vehicles] = await Promise.all([saleService.list(), stockService.list()]);
    return { sales, vehicles };
  });

  if (state.status === "loading") return <Spinner animation="border" role="status" aria-label="Chargement" />;
  if (state.status === "error") return <ErrorAlert message={state.error} />;

  const summary = financeSummary(state.data.sales, state.data.vehicles, year, today);
  const { totals, previous, stock, receivable } = summary;
  const missingCost = totals.sold - totals.withMargin;
  const comparedWith = summary.previousToDate
    ? `même période en ${year - 1} : `
    : `${year - 1} : `;

  return (
    <section>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
        <p className="text-secondary mb-0 me-auto">
          Chiffres tirés des <strong>factures</strong> et du <strong>stock du garage</strong>.
        </p>
        {summary.years.length > 1 && (
          <div className="chc-segmented ms-auto" role="group" aria-label="Année">
            {summary.years.map((y) => (
              <button
                key={y}
                type="button"
                className={y === year ? "is-active" : undefined}
                aria-pressed={y === year}
                onClick={() => setYear(y)}
              >
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      <Row xs={1} sm={2} xl={4} className="g-3 mb-4">
        <Col>
          <StatTile
            label="Chiffre d'affaires"
            value={euros.format(totals.revenue)}
            icon={ADMIN_ICONS.invoice}
            current={totals.revenue}
            previous={previous.revenue}
            hint={`${comparedWith}${euros.format(previous.revenue)}`}
            trend={summary.months.map((m) => m.revenue)}
          />
        </Col>
        <Col>
          <StatTile
            label="Véhicules vendus"
            value={String(totals.sold)}
            icon={ADMIN_ICONS.listing}
            current={totals.sold}
            previous={previous.sold}
            hint={`${comparedWith}${previous.sold}`}
            trend={summary.months.map((m) => m.sold)}
          />
        </Col>
        <Col>
          <StatTile
            label="Marge estimée"
            value={totals.withMargin > 0 ? euros.format(totals.margin) : "—"}
            icon={ADMIN_ICONS.finance}
            hint={
              <>
                {totals.averageMargin !== null && <>{euros.format(totals.averageMargin)} par véhicule en moyenne</>}
                {missingCost > 0 && (
                  <div className="text-warning-emphasis">
                    {plural(missingCost, "vente")} sans prix d&apos;achat, hors calcul
                  </div>
                )}
                {totals.sold === 0 && "Aucune vente facturée"}
              </>
            }
          />
        </Col>
        <Col>
          <StatTile
            label="Délai moyen de vente"
            value={totals.averageDaysToSell !== null ? durationDays(totals.averageDaysToSell) : "—"}
            icon={ADMIN_ICONS.calendar}
            hint="De l'entrée au garage à la facture"
          />
        </Col>
      </Row>

      <Row className="g-3 mb-4">
        <Col xxl={8}>
          <Card className="h-100">
            <Card.Body>
              <h2 className="h6 mb-3">Chiffre d&apos;affaires par mois · {year}</h2>
              <MonthlyRevenueChart
                months={summary.months}
                currentMonth={year === currentYear ? today.slice(0, 7) : undefined}
              />
            </Card.Body>
          </Card>
        </Col>
        <Col xxl={4}>
          <Card className="h-100">
            <Card.Body>
              <h2 className="h6 mb-3">Stock et trésorerie · aujourd&apos;hui</h2>
              <dl className="chc-finance-facts mb-0">
                <div>
                  <dt>Véhicules au garage</dt>
                  <dd className="chc-num">{stock.count}</dd>
                </div>
                <div>
                  <dt>
                    Valeur du stock
                    <span className="d-block small text-secondary fw-normal">au prix de revient</span>
                  </dt>
                  <dd className="chc-num">
                    {euros.format(stock.value)}
                    {stock.withoutCost > 0 && (
                      <span className="d-block small text-warning-emphasis fw-normal">
                        + {plural(stock.withoutCost, "véhicule")} sans prix d&apos;achat
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    Marge potentielle
                    <span className="d-block small text-secondary fw-normal">aux prix visés</span>
                  </dt>
                  <dd className="chc-num">{euros.format(stock.potentialMargin)}</dd>
                </div>
                <div>
                  <dt>
                    À encaisser
                    <span className="d-block small text-secondary fw-normal">
                      {receivable.count > 0 ? plural(receivable.count, "bon") + " de commande" : "aucun bon en attente"}
                    </span>
                  </dt>
                  <dd className="chc-num">{euros.format(receivable.amount)}</dd>
                </div>
              </dl>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Card className="mb-4">
        <Card.Body>
          <h2 className="h6 mb-3">Véhicules vendus en {year}</h2>
          {summary.sales.length === 0 ? (
            <Alert variant="light" className="border mb-0">
              Aucune facture en {year}.
            </Alert>
          ) : (
            <div className="chc-admin-table">
              <Table responsive className="align-middle mb-0 chc-table-cards chc-finance-table">
                <thead>
                  <tr>
                    <th>Facture</th>
                    <th>Véhicule</th>
                    <th className="text-end">Vendu</th>
                    <th className="text-end">Prix de revient</th>
                    <th className="text-end">Marge estimée</th>
                    <th className="text-end">Délai</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.sales.map((sale) => (
                    <tr key={sale.saleId}>
                      <td data-label="Facture">
                        <Link href={withLocale(`/admin/ventes/${sale.saleId}`)} className="text-decoration-none">
                          <DocumentChip kind="invoice" number={sale.invoiceNumber} />
                        </Link>
                        <div className="small text-secondary mt-1">{day.format(new Date(sale.issuedAt))}</div>
                      </td>
                      <td data-label="Véhicule" className="chc-col-vehicle">
                        <div className="text-truncate">
                          {sale.vehicleId ? (
                            <Link href={withLocale(`/admin/stock/${sale.vehicleId}`)} className="text-reset">
                              {sale.label}
                            </Link>
                          ) : (
                            sale.label
                          )}
                        </div>
                        <div className="small text-secondary text-truncate">{sale.buyerName}</div>
                      </td>
                      <td data-label="Vendu" className="text-end chc-num fw-semibold">
                        {formatEuros(sale.revenue)}
                      </td>
                      <td data-label="Prix de revient" className="text-end chc-num">
                        {sale.costPrice !== null ? (
                          formatEuros(sale.costPrice)
                        ) : (
                          <span className="small text-warning-emphasis">prix d&apos;achat inconnu</span>
                        )}
                      </td>
                      <td data-label="Marge estimée" className="text-end chc-num fw-semibold">
                        <Margin value={sale.margin} />
                      </td>
                      <td data-label="Délai" className="text-end text-nowrap">
                        {sale.daysToSell === null ? "—" : sale.daysToSell === 0 ? "même jour" : `${sale.daysToSell} j`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      <Card className="mb-4">
        <Card.Body>
          <h2 className="h6 mb-1">Au garage depuis plus de {STAGNANT_DAYS} jours</h2>
          <p className="small text-secondary mb-3">À relancer : baisse de prix, nouvelles photos, mise en avant…</p>
          {stock.stagnant.length === 0 ? (
            <p className="text-secondary mb-0">Aucun véhicule : le stock tourne bien.</p>
          ) : (
            <ul className="list-unstyled mb-0 chc-finance-stagnant">
              {stock.stagnant.map((vehicle) => (
                <li key={vehicle.id}>
                  <div style={{ minWidth: 0 }}>
                    <Link href={withLocale(`/admin/stock/${vehicle.id}`)} className="fw-semibold text-reset d-block text-truncate">
                      {vehicle.label}
                    </Link>
                    <span className="small text-secondary">{vehicle.reference}</span>
                  </div>
                  <span className="ms-auto text-nowrap text-end chc-num">
                    <strong className="d-block">{vehicle.daysInStock} j</strong>
                    {vehicle.targetPrice !== null && (
                      <span className="small text-secondary">visé {euros.format(vehicle.targetPrice)}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>

      <p className="small text-secondary mb-0">
        Marge estimée = prix de vente − prix d&apos;achat − frais, hors TVA : sous le régime de la marge, la TVA due
        sur la marge (21/121) est déduite ; sous le régime normal, le prix est pris hors TVA. Indicatif — les chiffres
        officiels restent ceux de votre comptabilité.
      </p>
    </section>
  );
}
