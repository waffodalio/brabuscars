"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Form from "react-bootstrap/Form";
import { useLanguage } from "@/context/LanguageContext";
import { ApiClientError } from "@/services/apiClient";
import { listingService } from "@/services/listingService";
import type { Listing } from "@/types/listing";
import { EURO_NORMS, euroNormLabel, type Equipment } from "@/types/listingDetails";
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
  type BestRule,
} from "@/utils/compareInsights";
import { MAX_COMPARE, useCompare } from "@/utils/compareStore";
import { formatMileage, formatPrice } from "@/utils/listingLabels";
import { listingPath } from "@/utils/listingPath";
import { vehicleTitle } from "@/utils/vehicleLabels";

interface Row {
  key: string;
  label: string;
  hint?: string;
  value: (listing: Listing) => ReactNode;
  /** What « only the differences » compares (defaults to the shown value). */
  raw?: (listing: Listing) => unknown;
  /** Numeric rows: the best column is highlighted and counts for the verdict. */
  best?: BestRule;
  /** Sub-heading the row sits under (equipment group). */
  group?: string;
}

interface Section {
  key: string;
  title: string;
  rows: Row[];
}

const COVER_OPTIONS = "M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3";
const SHARE = "M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13";
const TROPHY = "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3";

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * Comparator: the cars picked with « Comparer » (up to 3), side by side, by
 * section (essentials, engine, warranty, equipment item by item). Each car is
 * refreshed from the API; the best value of each measurable row is
 * highlighted, each car lists its strengths and the verdict names the car
 * winning the most rows (`utils/compareInsights`, tested). « Only the
 * differences » hides the rows where the cars agree; the comparison can be
 * shared as a link (`/comparer?ids=3,7,12`), which loads those cars.
 */
export default function ComparePage() {
  const { t, locale, withLocale } = useLanguage();
  const { items, remove, replace } = useCompare();
  /** Latest data per id; `null` when the listing is gone or no longer public. */
  const [fresh, setFresh] = useState<Record<number, Listing | null>>({});
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [copied, setCopied] = useState(false);
  const ids = items.map((item) => item.id).join(",");

  // A shared link (`?ids=…`) replaces the picks with its cars, then the
  // address goes back to plain /comparer (the picks live in the tab).
  useEffect(() => {
    const shared = idsFromParam(new URLSearchParams(window.location.search).get("ids"), MAX_COMPARE);
    if (shared.length === 0) return;
    window.history.replaceState(null, "", window.location.pathname);
    Promise.allSettled(shared.map((id) => listingService.getById(id))).then((results) => {
      const found = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
      if (found.length > 0) replace(found);
    });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ids) return;
    for (const id of ids.split(",").map(Number)) {
      listingService
        .getById(id)
        .then((listing) => setFresh((current) => ({ ...current, [id]: listing })))
        .catch((err: unknown) => {
          if (err instanceof ApiClientError && err.status === 404) {
            setFresh((current) => ({ ...current, [id]: null }));
          }
        });
    }
  }, [ids]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const listings = items.map((item) => fresh[item.id] ?? item);
  const gone = (listing: Listing) => fresh[listing.id] === null || listing.status !== "published";
  const available = listings.filter((listing) => !gone(listing));

  if (listings.length === 0) {
    return (
      <section className="chc-compare-empty">
        <span className="chc-compare-empty-icon" aria-hidden="true">
          <Icon d={COVER_OPTIONS} size={30} />
        </span>
        <h1 className="h3">{t.compare.title}</h1>
        <p className="text-secondary mb-4">{t.compare.empty}</p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Link href={withLocale("/annonces")} className="btn btn-primary">
            {t.compare.browse}
          </Link>
          <Link href={withLocale("/trouver")} className="btn btn-outline-primary">
            {t.finder.cta}
          </Link>
        </div>
      </section>
    );
  }

  const today = new Date();
  const dash = "—";
  const yesNo = (value: boolean) =>
    value ? (
      <span className="chc-compare-yes" title={t.details.yes}>
        <span aria-hidden="true">✓</span>
        <span className="visually-hidden">{t.details.yes}</span>
      </span>
    ) : (
      <span className="chc-compare-no" title={t.compare.no}>
        <span aria-hidden="true">—</span>
        <span className="visually-hidden">{t.compare.no}</span>
      </span>
    );

  const equipment = equipmentRows(available.length > 0 ? available : listings);
  const sections: Section[] = [
    {
      key: "essentials",
      title: t.compare.sections.essentials,
      rows: [
        {
          key: "price",
          label: t.compare.price,
          value: (l) => formatPrice(l.price, locale),
          best: { pick: "min", of: (l) => l.price },
        },
        { key: "year", label: t.listingDetail.year, value: (l) => l.year, best: { pick: "max", of: (l) => l.year } },
        { key: "age", label: t.compare.age, value: (l) => t.compare.ageValue(ageYears(l, today)), raw: (l) => ageYears(l, today) },
        {
          key: "mileage",
          label: t.listingDetail.mileage,
          value: (l) => formatMileage(l.mileage, locale),
          best: { pick: "min", of: (l) => l.mileage },
        },
        {
          key: "kmPerYear",
          label: t.compare.kmPerYear,
          hint: t.compare.kmPerYearHint,
          value: (l) => formatMileage(kmPerYear(l, today), locale),
          best: { pick: "min", of: (l) => kmPerYear(l, today) },
        },
        { key: "category", label: t.listingDetail.category, value: (l) => l.category?.name ?? dash },
        { key: "doors", label: t.listingDetail.doors, value: (l) => l.doors ?? dash },
        { key: "color", label: t.listingDetail.color, value: (l) => l.color ?? dash },
      ],
    },
    {
      key: "engine",
      title: t.compare.sections.engine,
      rows: [
        { key: "fuel", label: t.listingDetail.fuel, value: (l) => t.vehicle.fuelType[l.fuelType] },
        { key: "gearbox", label: t.listingDetail.gearbox, value: (l) => t.vehicle.transmission[l.transmission] },
        {
          key: "power",
          label: t.listingDetail.power,
          value: (l) => (l.power ? `${l.power} ${t.vehicle.powerUnit}` : dash),
          best: { pick: "max", of: (l) => l.power },
        },
        {
          key: "euroNorm",
          label: t.details.euroNorm,
          value: (l) => (l.euroNorm ? euroNormLabel(l.euroNorm) : dash),
          best: { pick: "max", of: (l) => (l.euroNorm ? EURO_NORMS.indexOf(l.euroNorm) : null) },
        },
        {
          key: "co2",
          label: t.details.co2,
          value: (l) => (l.co2 != null ? `${l.co2} ${t.details.co2Unit}` : dash),
          best: { pick: "min", of: (l) => l.co2 },
        },
      ],
    },
    {
      key: "warranty",
      title: t.compare.sections.warranty,
      rows: [
        {
          key: "warranty",
          label: t.details.warrantyTitle,
          value: (l) => (l.warrantyMonths ? t.details.warrantyLength(l.warrantyMonths) : dash),
          best: { pick: "max", of: (l) => l.warrantyMonths ?? 0 },
        },
        {
          key: "warrantyKind",
          label: t.compare.warrantyKind,
          value: (l) => (l.warrantyMonths && l.warrantyKind ? t.details.warrantyKinds[l.warrantyKind] : dash),
        },
        {
          key: "covered",
          label: t.details.warrantyCovers,
          value: (l) => {
            const parts = [
              ...(l.warrantyCoverage ?? []).map((item) => t.details.coverage[item]),
              ...(l.warrantyCustom ?? []),
            ];
            return l.warrantyMonths && parts.length > 0 ? (
              <span title={parts.join(", ")}>{t.compare.covered(parts.length)}</span>
            ) : (
              dash
            );
          },
          raw: (l) => (l.warrantyMonths ? [...(l.warrantyCoverage ?? []), ...(l.warrantyCustom ?? [])] : []),
          best: {
            pick: "max",
            of: (l) => (l.warrantyMonths ? (l.warrantyCoverage?.length ?? 0) + (l.warrantyCustom?.length ?? 0) : 0),
          },
        },
        {
          key: "carPass",
          label: t.details.carPass,
          value: (l) => yesNo(l.hasCarPass),
          raw: (l) => l.hasCarPass,
          best: { pick: "max", of: (l) => (l.hasCarPass ? 1 : 0) },
        },
      ],
    },
    {
      key: "equipment",
      title: t.compare.sections.equipment,
      rows: [
        {
          key: "equipmentCount",
          label: t.compare.equipmentCount,
          value: (l) => l.equipment?.length ?? 0,
          best: { pick: "max", of: (l) => l.equipment?.length ?? 0 },
        },
        ...equipment.flatMap((section) =>
          section.items.map(
            (item: Equipment): Row => ({
              key: item,
              label: t.details.equipment[item],
              value: (l) => yesNo((l.equipment ?? []).includes(item)),
              raw: (l) => (l.equipment ?? []).includes(item),
              group: t.details.equipmentGroups[section.group],
            }),
          ),
        ),
      ],
    },
  ];

  // Verdict: only the cars still for sale take part.
  const allRows = sections.flatMap((section) => section.rows);
  const rules = Object.fromEntries(allRows.flatMap((row) => (row.best ? [[row.key, row.best]] : [])));
  const wins = winsByCar(available, rules);
  const decided = wins.reduce((sum, list) => sum + list.length, 0);
  const winner = overallWinner(wins);
  const winsOf = (listing: Listing) => wins[available.findIndex((car) => car.id === listing.id)] ?? [];
  const labelOf = (key: string) => allRows.find((row) => row.key === key)?.label ?? key;
  const isBest = (row: Row, listing: Listing) => {
    const index = bestIndex(available, row.best);
    return index >= 0 && available[index].id === listing.id;
  };
  const rowValue = (row: Row, listing: Listing) => (row.raw ? row.raw(listing) : row.value(listing));
  const visible = (row: Row) =>
    !onlyDifferences || listings.length < 2 || differs(listings.map((listing) => rowValue(row, listing)));

  async function share() {
    const url = `${window.location.origin}${withLocale("/comparer")}?ids=${ids}`;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: t.compare.title, url });
        return;
      } catch {
        /* closed by the user: fall back to copying */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt(t.compare.share, url);
    }
  }

  const empty = listings.length < MAX_COMPARE;
  const columns = listings.length + (empty ? 1 : 0) + 1;

  return (
    <section>
      <div className="d-flex flex-wrap align-items-start gap-3 mb-4">
        <div className="me-auto">
          <h1 className="h3 mb-1">{t.compare.title}</h1>
          <p className="text-secondary mb-0">{t.compare.lead}</p>
        </div>
        <div className="d-flex flex-wrap align-items-center justify-content-end gap-3 ms-auto">
          {listings.length > 1 && (
            <Form.Check
              type="switch"
              id="compare-differences"
              label={t.compare.onlyDifferences}
              checked={onlyDifferences}
              onChange={(event) => setOnlyDifferences(event.target.checked)}
            />
          )}
          <button type="button" className="btn btn-outline-primary d-inline-flex align-items-center gap-2" onClick={() => void share()}>
            <Icon d={SHARE} />
            {copied ? t.compare.shareCopied : t.compare.share}
          </button>
        </div>
      </div>

      {available.length > 1 && decided > 0 && (
        <div className="chc-compare-verdict mb-4" role="status">
          <span className="chc-compare-verdict-icon" aria-hidden="true">
            <Icon d={TROPHY} size={22} />
          </span>
          <div>
            <div className="fw-bold">{t.compare.verdict}</div>
            <div>
              {winner >= 0
                ? t.compare.verdictWinner(available[winner].title, wins[winner].length, decided)
                : t.compare.verdictTie}
            </div>
            <div className="chc-compare-verdict-scores">
              {available.map((listing, index) => (
                <span key={listing.id} className={index === winner ? "is-winner" : undefined}>
                  {listing.title} · {t.compare.wins(wins[index].length)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="chc-compare-scroll">
        <table className="chc-compare-table">
          <thead>
            <tr>
              <th scope="col" className="chc-compare-corner" />
              {listings.map((listing) => {
                const gap = available.length > 1 && !gone(listing) ? priceGap(listing, available) : null;
                const strengths = gone(listing) ? [] : winsOf(listing);
                return (
                  <th key={listing.id} scope="col" className="chc-compare-car">
                    <div className="chc-compare-photo">
                      {listing.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={listing.images[0].thumbnailUrl} alt="" />
                      ) : (
                        <span aria-hidden="true">🚗</span>
                      )}
                      <button
                        type="button"
                        className="chc-compare-remove"
                        aria-label={`${t.compare.removeColumn} : ${listing.title}`}
                        title={t.compare.removeColumn}
                        onClick={() => remove(listing.id)}
                      >
                        ×
                      </button>
                      {available.length > 1 && available[winner]?.id === listing.id && (
                        <span className="chc-compare-crown" title={t.compare.verdict}>
                          <Icon d={TROPHY} size={14} />
                        </span>
                      )}
                    </div>
                    <Link href={withLocale(listingPath(listing))} className="chc-compare-title">
                      {listing.title}
                    </Link>
                    <div className="chc-compare-sub">{vehicleTitle(listing)}</div>
                    <div className="chc-compare-price chc-num">
                      {formatPrice(listing.price, locale)}
                      {gap !== null && (
                        <span className={`chc-compare-gap${gap === 0 ? " is-cheapest" : ""}`}>
                          {gap === 0 ? t.compare.cheapest : t.compare.moreExpensive(formatPrice(gap, locale))}
                        </span>
                      )}
                    </div>
                    {gone(listing) ? (
                      <span className="badge text-bg-secondary mt-1">{t.compare.unavailable}</span>
                    ) : (
                      listing.reserved && <span className="badge text-bg-warning mt-1">{t.reservation.reservedBadge}</span>
                    )}
                    {available.length > 1 && !gone(listing) && (
                      <div className="chc-compare-strengths">
                        <span className="visually-hidden">{t.compare.strengths} : </span>
                        {strengths.length === 0 ? (
                          <span className="text-secondary">{t.compare.noStrength}</span>
                        ) : (
                          strengths.map((key) => (
                            <span key={key} className="chc-compare-strength">
                              {labelOf(key)}
                            </span>
                          ))
                        )}
                      </div>
                    )}
                  </th>
                );
              })}
              {empty && (
                <th scope="col" className="chc-compare-car">
                  <Link href={withLocale("/annonces")} className="chc-compare-add">
                    <span aria-hidden="true">+</span>
                    {t.compare.addMore}
                  </Link>
                </th>
              )}
            </tr>
          </thead>
          {sections.map((section) => {
            const rows = section.rows.filter(visible);
            return (
              <tbody key={section.key}>
                <tr className="chc-compare-section">
                  <th scope="colgroup" colSpan={columns}>
                    {section.title}
                  </th>
                </tr>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns} className="text-secondary small">
                      {t.compare.noDifference}
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <Fragment key={row.key}>
                      {row.group && row.group !== rows[index - 1]?.group && (
                        <tr className="chc-compare-group">
                          <th scope="colgroup" colSpan={columns}>
                            {row.group}
                          </th>
                        </tr>
                      )}
                      <tr>
                        <th scope="row" title={row.hint}>
                          {row.label}
                        </th>
                        {listings.map((listing) => {
                          const best = isBest(row, listing);
                          return (
                            <td key={listing.id} className={best ? "is-best" : undefined}>
                              {row.value(listing)}
                              {best && <span className="chc-compare-best">{t.compare.best}</span>}
                            </td>
                          );
                        })}
                        {empty && <td aria-hidden="true" />}
                      </tr>
                    </Fragment>
                  ))
                )}
              </tbody>
            );
          })}
        </table>
      </div>
    </section>
  );
}
