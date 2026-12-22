"use client";

import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { listingService } from "@/services/listingService";
import type { HistoryEntry } from "@/types/listingHistory";
import { describeEntry } from "@/utils/listingHistory";

const DATE = new Intl.DateTimeFormat("fr-BE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Brussels",
});

/**
 * Timeline of a listing: created, edited (price, mileage…), published, sold…
 * with the administrator who did it. `refreshKey` reloads it after a change
 * made on the same page.
 */
export function ListingHistoryPanel({ listingId, refreshKey }: { listingId: number; refreshKey: string }) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listingService
      .history(listingId)
      .then((rows) => {
        if (!cancelled) {
          setEntries(rows);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Impossible de charger l'historique.");
      });
    return () => {
      cancelled = true;
    };
  }, [listingId, refreshKey]);

  return (
    <section className="mt-4" aria-labelledby="listing-history-title">
      <h3 id="listing-history-title" className="h6">
        Historique
      </h3>
      {error && <ErrorAlert message={error} />}
      {!error && entries === null && <p className="small text-secondary mb-0">Chargement…</p>}
      {entries?.length === 0 && (
        <p className="small text-secondary mb-0">Aucune modification enregistrée pour cette annonce.</p>
      )}
      {entries && entries.length > 0 && (
        <ul className="list-unstyled small mb-0">
          {entries.map((entry) => {
            const { title, details } = describeEntry(entry);
            return (
              <li key={entry.id} className="border-start ps-3 pb-3">
                <div>
                  <span className="fw-semibold">{title}</span>
                  <span className="text-secondary">
                    {" "}
                    · {DATE.format(new Date(entry.createdAt))} ·{" "}
                    {entry.actor ? `${entry.actor.firstName} ${entry.actor.lastName}` : "compte supprimé"}
                  </span>
                </div>
                {details.length > 0 && (
                  <ul className="mb-0 ps-3">
                    {details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
