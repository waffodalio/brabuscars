"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "react-bootstrap/Card";
import Spinner from "react-bootstrap/Spinner";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ErrorAlert } from "@/components/ErrorAlert";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { usePublicErrorMessage } from "@/hooks/usePublicErrorMessage";
import { INTL_LOCALES } from "@/i18n/locales";
import { searchAlertService } from "@/services/searchAlertService";
import type { SearchAlert } from "@/types/searchAlert";
import { describeAlert } from "@/utils/searchAlerts";

/**
 * « Mes alertes » on the account page (anchor `#alertes`, the link of the
 * alert e-mails): each saved search in words, when it last sent something,
 * and a way to delete it (confirmed in a bubble).
 */
export function MySearchAlerts() {
  const { t, locale, withLocale } = useLanguage();
  const toMessage = usePublicErrorMessage();
  const toast = useToast();
  const [items, setItems] = useState<SearchAlert[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    searchAlertService
      .list()
      .then(setItems)
      .catch((err: unknown) => {
        setItems([]);
        setError(toMessage(err, t.alerts.mineError));
      });
  }, [t, toMessage]);

  useEffect(() => {
    load();
  }, [load]);

  // Opened from an e-mail (`/mon-compte#alertes`): scroll once the list is there.
  useEffect(() => {
    if (items !== null && window.location.hash === "#alertes") {
      document.getElementById("alertes")?.scrollIntoView({ block: "start" });
    }
  }, [items]);

  async function remove(alert: SearchAlert) {
    setBusyId(alert.id);
    setError("");
    try {
      await searchAlertService.remove(alert.id);
      setItems((current) => current?.filter((item) => item.id !== alert.id) ?? null);
      toast.success(t.toasts.alertRemoved);
    } catch (err) {
      toast.error(toMessage(err, t.alerts.removeError));
    } finally {
      setBusyId(null);
    }
  }

  const day = new Intl.DateTimeFormat(INTL_LOCALES[locale], { dateStyle: "long" });

  return (
    <Card className="mb-4" id="alertes" style={{ scrollMarginTop: 90 }}>
      <Card.Body className="p-4">
        <h2 className="h5 mb-1">{t.alerts.mineTitle}</h2>
        <p className="text-secondary small mb-3">{t.alerts.mineIntro}</p>
        <ErrorAlert message={error} />
        {items === null ? (
          <Spinner animation="border" size="sm" role="status" aria-label={t.common.loading} />
        ) : items.length === 0 ? (
          <>
            <p className="text-secondary mb-3">{t.alerts.mineEmpty}</p>
            <div className="d-flex justify-content-end">
              <Link href={withLocale("/annonces")} className="btn btn-outline-primary btn-sm">
                {t.alerts.browse}
              </Link>
            </div>
          </>
        ) : (
          <ul className="list-unstyled mb-0 chc-alert-list">
            {items.map((alert) => {
              const parts = describeAlert(alert, t, locale);
              return (
                <li key={alert.id}>
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="d-flex flex-wrap gap-1">
                      {parts.length === 0 ? (
                        <span className="chc-alert-chip">{t.alerts.everything}</span>
                      ) : (
                        parts.map((part) => (
                          <span key={part} className="chc-alert-chip">
                            {part}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="small text-secondary mt-1">
                      {alert.lastNotifiedAt
                        ? t.alerts.lastSent(day.format(new Date(alert.lastNotifiedAt)))
                        : t.alerts.neverSent}
                    </div>
                  </div>
                  <ConfirmButton
                    variant="outline-secondary"
                    className="text-nowrap align-self-center"
                    disabled={busyId === alert.id}
                    message={t.alerts.removeConfirm}
                    confirmLabel={t.alerts.removeYes}
                    onConfirm={() => remove(alert)}
                  >
                    {t.alerts.remove}
                  </ConfirmButton>
                </li>
              );
            })}
          </ul>
        )}
      </Card.Body>
    </Card>
  );
}
