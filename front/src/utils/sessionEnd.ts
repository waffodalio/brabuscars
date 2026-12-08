/**
 * Sections that need a session: when it ends there, the page's guard sends
 * the user to the login page, and they come back to where they were.
 * Elsewhere (public pages) they simply carry on as a visitor.
 */
const PRIVATE_SECTIONS = new Set(["admin", "mon-compte", "favoris"]);

/** `/fr/admin/ventes/3` → true ; `/fr/annonces` → false. The locale is the 1st segment. */
export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_SECTIONS.has(pathname.split("/")[2] ?? "");
}

/** How often, at most, the session is re-checked when the tab comes back to the foreground. */
export const SESSION_RECHECK_MS = 60_000;
