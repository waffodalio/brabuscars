"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Spinner from "react-bootstrap/Spinner";
import { useLanguage } from "@/context/LanguageContext";
import { useShowcase } from "@/hooks/useShowcase";

/**
 * Wraps the garage-register and invoicing pages: in showcase mode (the API
 * answers 404 for them) an address typed or bookmarked goes back to the
 * listings instead of showing an empty page.
 */
export function GarageOnly({ children }: { children: ReactNode }) {
  const showcase = useShowcase();
  const router = useRouter();
  const { withLocale } = useLanguage();

  useEffect(() => {
    if (showcase === true) router.replace(withLocale("/admin/annonces"));
  }, [showcase, router, withLocale]);

  if (showcase === null || showcase === true) {
    return <Spinner animation="border" role="status" aria-label="Chargement" />;
  }
  return <>{children}</>;
}
