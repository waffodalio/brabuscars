import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/i18n/metadata";

/**
 * Web app manifest (`/manifest.webmanifest`): name and icon given to the
 * shortcut when the site is added to a phone's home screen. Deliberately no
 * service worker (no offline mode, nothing cached: prices and availability
 * must always be live) and `minimal-ui`, not `standalone`, so sign-in with
 * Google and the browser's own controls keep working.
 *
 * `start_url: "/"` goes through `proxy.ts`, which redirects to the last
 * language used on this device.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: "Véhicules d'occasion · BrabusCars",
    start_url: "/",
    scope: "/",
    display: "minimal-ui",
    background_color: "#f2f1ed",
    theme_color: "#1f4b7a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
