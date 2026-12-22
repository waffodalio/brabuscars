"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useCookieConsent } from "@/context/CookieConsentContext";
import { analyticsService } from "@/services/analyticsService";
import { pageKey } from "@/utils/listingPath";

/**
 * Reports each public page displayed to the internal audience measurement —
 * only once the visitor has accepted the measurement cookie, and never for
 * the back-office. Also reports how long the page stayed in view (tab visible),
 * when the visitor leaves it. Renders nothing; failures are ignored so
 * measurement can never disturb browsing.
 */
export function PageViewTracker() {
  const pathname = usePathname();
  const { consent } = useCookieConsent();
  const allowed = consent?.analytics === true;
  /**
   * Last page sent: avoids a double count when React re-runs the effect, or
   * when only the words of a listing address are fixed (`/annonces/5` →
   * `/annonces/5-mercedes…`), which is the same page.
   */
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    if (!allowed || pathname.split("/")[2] === "admin") return;
    const key = pageKey(pathname);
    if (lastTracked.current === key) return;
    lastTracked.current = key;
    analyticsService.trackPageView(pathname).catch(() => {
      /* measurement is best-effort */
    });
  }, [pathname, allowed]);

  // Time in view of the current page, sent once when the visitor leaves it.
  useEffect(() => {
    if (!allowed || pathname.split("/")[2] === "admin") return;
    let visibleSince: number | null = document.visibilityState === "visible" ? Date.now() : null;
    let visibleMs = 0;
    let sent = false;

    const pause = () => {
      if (visibleSince !== null) {
        visibleMs += Date.now() - visibleSince;
        visibleSince = null;
      }
    };
    const send = () => {
      pause();
      if (sent) return;
      sent = true;
      const seconds = Math.round(visibleMs / 1000);
      if (seconds < 1) return;
      analyticsService.trackDuration(pathname, seconds).catch(() => {
        /* measurement is best-effort */
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        visibleSince = Date.now();
      } else {
        // Phones rarely fire `pagehide`: leaving the tab is the reliable moment.
        send();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", send);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", send);
      send(); // client-side navigation to another page
    };
  }, [pathname, allowed]);

  return null;
}
