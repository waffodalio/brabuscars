"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";
import { useCookieConsent } from "@/context/CookieConsentContext";
import { analyticsService } from "@/services/analyticsService";
import type { SiteEventName } from "@/types/analytics";

/**
 * Returns a function counting one action of the visitor (« Appeler »,
 * « Partager »…) on the current page. Does nothing without the consent to the
 * audience measurement, and never on the back-office; failures are ignored.
 */
export function useTrackEvent(): (name: SiteEventName) => void {
  const pathname = usePathname();
  const { consent } = useCookieConsent();
  const allowed = consent?.analytics === true;

  return useCallback(
    (name) => {
      if (!allowed || pathname.split("/")[2] === "admin") return;
      analyticsService.trackEvent(name, pathname).catch(() => {
        /* measurement is best-effort */
      });
    },
    [allowed, pathname],
  );
}
