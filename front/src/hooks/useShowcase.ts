"use client";

import { useCompany } from "@/context/CompanyContext";

/**
 * Showcase mode (`SHOWCASE_MODE` on the API): the site only manages
 * listings, with no garage register and no invoicing. `null` until the
 * company information has loaded.
 */
export function useShowcase(): boolean | null {
  return useCompany()?.showcase ?? null;
}
