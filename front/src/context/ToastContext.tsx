"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import ToastContainer from "react-bootstrap/ToastContainer";

export type ToastVariant = "success" | "info" | "warning" | "danger";

interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

/** How long each kind stays on screen (errors a bit longer: they are read slower). */
const DURATION_MS: Record<ToastVariant, number> = {
  success: 5_000,
  info: 6_000,
  warning: 7_000,
  danger: 8_000,
};

/** A long message needs longer to be read: ~45 ms per character, at most 15 s. */
function durationOf(variant: ToastVariant, message: string): number {
  return Math.min(15_000, Math.max(DURATION_MS[variant], 3_000 + message.length * 45));
}

/** Toasts shown at once: the oldest goes when a fourth arrives. */
const MAX_VISIBLE = 3;

export interface Toasts {
  success: (message: string) => void;
  info: (message: string) => void;
  warning: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<Toasts | null>(null);
const subscribeNever = () => () => {};

/**
 * Short messages to the visitor — « compte créé », « alerte enregistrée »,
 * a failed request… — shown over the page and gone after a few seconds, so
 * they never push the layout around or stay on screen once read. Rendered in
 * a portal under `<body>`: an ancestor with a transform would otherwise
 * break `position: fixed`.
 *
 * Errors are announced assertively (`role="alert"`), the rest politely.
 * The same message shown again replaces the previous one (its timer restarts)
 * instead of piling up.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  // False while rendering on the server, true in the browser: the portal
  // needs `document.body`.
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  const push = useCallback((variant: ToastVariant, message: string) => {
    if (!message) return;
    setItems((current) => {
      const others = current.filter((item) => !(item.variant === variant && item.message === message));
      return [...others, { id: nextId.current++, variant, message }].slice(-MAX_VISIBLE);
    });
  }, []);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toasts = useMemo<Toasts>(
    () => ({
      success: (message) => push("success", message),
      info: (message) => push("info", message),
      warning: (message) => push("warning", message),
      error: (message) => push("danger", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={toasts}>
      {children}
      {mounted &&
        createPortal(
          // Under the navigation bar (it would hide the account menu otherwise).
          // No `position` prop: it adds `top-0 !important`, which beats the offset.
          <ToastContainer className="position-fixed end-0 p-3" style={{ zIndex: 2000, top: 64 }}>
            {items.map((item) => (
              <ToastCard key={item.id} item={item} onClose={() => dismiss(item.id)} />
            ))}
          </ToastContainer>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

/**
 * One toast: plain Bootstrap markup rather than `react-bootstrap`'s `Toast`,
 * which forces `role="alert"` on every toast (a « compte créé » must be
 * announced politely, only errors assertively).
 */
function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const delay = durationOf(item.variant, item.message);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const timer = window.setTimeout(() => closeRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  const isError = item.variant === "danger";
  return (
    <div
      className="toast show"
      style={{ borderLeft: `4px solid var(--bs-${item.variant})` }}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <div className="toast-body d-flex align-items-start gap-3">
        <span className="flex-grow-1">{item.message}</span>
        <button
          type="button"
          className="btn-close btn-close-sm mt-1"
          aria-label="×"
          onClick={onClose}
        />
      </div>
    </div>
  );
}

/** `toast.success("…")`, `.info`, `.warning`, `.error`. */
export function useToast(): Toasts {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}
