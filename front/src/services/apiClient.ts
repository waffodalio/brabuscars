/**
 * Minimal typed HTTP client for the CHCars backend API.
 *
 * Authentication is cookie-based: the JWT lives in an httpOnly cookie the
 * browser attaches automatically (`credentials: "include"`). State-changing
 * requests carry the double-submit CSRF token, read from the readable
 * `chcars_csrf` cookie (or seeded from the login/register response).
 *
 * The frontend never talks to the database directly: every call goes through
 * this client to the backend REST API.
 */
import { invalidateQueries } from "@/utils/queryCache";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

const CSRF_COOKIE = "chcars_csrf";
const CSRF_HEADER = "X-CSRF-Token";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** Writes that never change a cached read (page views, favourites, contact, search alerts). */
const CACHE_NEUTRAL_PATHS = ["/analytics", "/favorites", "/contact", "/alerts"];

export interface ApiErrorBody {
  message: string;
  details?: unknown;
}

/** In-memory copy of the CSRF token, primed by login/register responses. */
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${CSRF_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(CSRF_COOKIE.length + 1)) : null;
}

/**
 * Session-end listeners. The API says a session is dead in two ways: a 401
 * on a route that needs one, or the `X-Session-Expired` header on a public
 * route that answered anonymously (e.g. the listings, where an admin whose
 * session ran out would otherwise silently see published adverts only).
 * `AuthProvider` subscribes: the app must stop showing the user signed in.
 */
const SESSION_EXPIRED_HEADER = "X-Session-Expired";
type SessionEndListener = () => void;
const sessionEndListeners = new Set<SessionEndListener>();

/** Called whenever a response shows the session is gone; returns the unsubscribe. */
export function onSessionEnd(listener: SessionEndListener): () => void {
  sessionEndListeners.add(listener);
  return () => {
    sessionEndListeners.delete(listener);
  };
}

function notifySessionEnd(): void {
  for (const listener of sessionEndListeners) listener();
}

/** `ApiClientError.status` when the request never got an HTTP response. */
export const NETWORK_ERROR_STATUS = 0;

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };
  // Let the browser set the multipart Content-Type (with its boundary).
  if (!isFormData) headers["Content-Type"] = "application/json";

  if (UNSAFE_METHODS.has(method)) {
    // The cookie first: it is the value the API checks (kept across session
    // renewals); the in-memory copy only covers a cookie the page can't read.
    const token = readCsrfCookie() ?? csrfToken;
    if (token) headers[CSRF_HEADER] = token;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      method,
      credentials: "include",
      headers,
    });
  } catch {
    // Offline, DNS failure, API down, CORS refusal…: no HTTP status at all.
    throw new ApiClientError("Network error", NETWORK_ERROR_STATUS);
  }

  if (response.status === 401 || response.headers.get(SESSION_EXPIRED_HEADER) === "1") {
    notifySessionEnd();
  }

  const hasJson = response.headers
    .get("content-type")
    ?.includes("application/json");
  // A proxy error page or truncated body must not surface as a SyntaxError.
  const body: unknown = hasJson
    ? await response.json().catch(() => undefined)
    : undefined;

  if (!response.ok) {
    const errorBody = body as ApiErrorBody | undefined;
    throw new ApiClientError(
      errorBody?.message ?? `Request failed with status ${response.status}`,
      response.status,
      errorBody?.details,
    );
  }

  // A write may change what the cached reads show (status, photos, sold…).
  if (UNSAFE_METHODS.has(method) && !CACHE_NEUTRAL_PATHS.some((prefix) => path.startsWith(prefix))) {
    invalidateQueries();
  }

  return body as T;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  /** `init` only for what a plain POST can't say, e.g. `keepalive` for a request sent as the page closes. */
  post: <T>(path: string, data?: unknown, init?: Pick<RequestInit, "keepalive">) =>
    request<T>(path, {
      ...init,
      method: "POST",
      body: data === undefined ? undefined : JSON.stringify(data),
    }),
  /** POST a `multipart/form-data` body (file upload). */
  postForm: <T>(path: string, form: FormData) =>
    request<T>(path, { method: "POST", body: form }),
  put: <T>(path: string, data: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(data) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
