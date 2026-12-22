"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Button from "react-bootstrap/Button";
import Offcanvas from "react-bootstrap/Offcanvas";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { ADMIN_ICONS, AdminIcon } from "./AdminIcon";
import { useShowcase } from "@/hooks/useShowcase";
import { adminNavGroups } from "./adminNav";
import { OPEN_PALETTE_EVENT, useShortcutLabel } from "./CommandPalette";

const ROLE_LABELS = { user: "Utilisateur", admin: "Admin", super_admin: "Super admin" };

/** The most specific link matching the current path (so « Nouvelle annonce » wins over « Annonces »). */
function activeHrefOf(pathname: string, hrefs: string[]): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * Back-office side menu, grouped by domain. Bootstrap responsive offcanvas:
 * a fixed column on the left from `lg` up, and below that a drawer opened by
 * the « Menu d'administration » button that slides in from the left.
 * Rendered by `MainLayout` outside the per-page keyed container, so it is not
 * remounted (nor re-animated) on every admin navigation.
 */
export function AdminSidebar() {
  const pathname = usePathname();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { withLocale } = useLanguage();
  const [show, setShow] = useState(false);
  const shortcut = useShortcutLabel();
  const showcase = useShowcase();

  if (!user || !isAdmin) return null;

  const groups = adminNavGroups(showcase, isSuperAdmin);
  const activeHref = activeHrefOf(
    pathname,
    groups.flatMap((group) => group.items.map((item) => withLocale(item.href))),
  );
  const close = () => setShow(false);

  return (
    <>
      <div className="container d-lg-none pt-3">
        <Button
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-2"
          aria-controls="admin-sidebar"
          onClick={() => setShow(true)}
        >
          <AdminIcon d={ADMIN_ICONS.menu} />
          Menu d&apos;administration
        </Button>
      </div>

      <aside className="chc-admin-sidebar">
        <Offcanvas
          id="admin-sidebar"
          className="chc-admin-drawer"
          show={show}
          onHide={close}
          placement="start"
          responsive="lg"
          aria-labelledby="admin-sidebar-title"
        >
          <Offcanvas.Header closeButton>
            <Offcanvas.Title id="admin-sidebar-title">Administration</Offcanvas.Title>
          </Offcanvas.Header>
          <Offcanvas.Body className="flex-column">
            <button
              type="button"
              className="chc-cmdk-trigger"
              onClick={() => {
                close();
                window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
              }}
            >
              <AdminIcon d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35" size={15} />
              <span className="flex-grow-1 text-start">Rechercher…</span>
              <kbd>{shortcut}</kbd>
            </button>
            <nav aria-label="Menu d'administration">
              {groups.map((group) => (
                <div key={group.title} className="chc-admin-sidebar-group">
                  <div className="chc-admin-sidebar-heading">{group.title}</div>
                  {group.items.map((item) => {
                    const href = withLocale(item.href);
                    const active = href === activeHref;
                    return (
                      <Link
                        key={item.href}
                        href={href}
                        onClick={close}
                        className={`chc-admin-sidebar-link${active ? " active" : ""}`}
                        aria-current={active ? "page" : undefined}
                      >
                        <AdminIcon d={item.icon} size={17} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ))}
              <div className="chc-admin-sidebar-group">
                <a
                  href={withLocale("/")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chc-admin-sidebar-link"
                >
                  <AdminIcon d={ADMIN_ICONS.external} size={17} />
                  Voir le site
                </a>
              </div>
            </nav>

            <div className="chc-admin-sidebar-account">
              <span className="chc-admin-avatar" aria-hidden="true">
                {`${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()}
              </span>
              <div className="lh-sm">
                <div className="fw-semibold text-body">
                  {user.firstName} {user.lastName}
                </div>
                <span className="badge rounded-pill text-bg-primary mt-1">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            </div>
          </Offcanvas.Body>
        </Offcanvas>
      </aside>
    </>
  );
}
