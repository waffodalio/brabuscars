import { randomBytes } from "node:crypto";
import ms from "ms";
import type { CookieOptions, Response } from "express";
import { env, isProduction } from "../config/env";
import { MFA_PENDING_TTL_SECONDS, OAUTH_STATE_TTL_SECONDS } from "./jwt";

export const AUTH_COOKIE = "chcars_token";
export const CSRF_COOKIE = "chcars_csrf";
/** httpOnly cookie carrying the "password OK, 2FA pending" token. */
export const MFA_COOKIE = "chcars_mfa";
/** httpOnly cookie binding a "Sign in with Google" attempt to this browser. */
export const OAUTH_COOKIE = "chcars_oauth";
/**
 * Audience-measurement cookie, set by the front end only after the visitor
 * consented (random UUID). Read by `POST /analytics/pageview`.
 */
export const VISITOR_COOKIE = "chcars_visitor_id";
/** Header the frontend echoes the CSRF cookie value into. */
export const CSRF_HEADER = "x-csrf-token";

/** Lifetime shared by both cookies, derived from the JWT expiry. */
const MAX_AGE_MS = (() => {
  const parsed = ms(env.JWT_EXPIRES_IN as ms.StringValue);
  return typeof parsed === "number" && parsed > 0 ? parsed : ms("1d");
})();

const baseOptions: CookieOptions = {
  path: "/",
  sameSite: "lax",
  secure: isProduction,
  maxAge: MAX_AGE_MS,
};

/**
 * Writes the auth cookie (httpOnly — unreadable by JS) and the CSRF cookie
 * (readable, so the SPA can echo it back in a header). Same value binding is
 * what the double-submit CSRF check verifies.
 */
export function setAuthCookies(res: Response, token: string): string {
  const csrfToken = randomBytes(24).toString("base64url");
  res.cookie(AUTH_COOKIE, token, { ...baseOptions, httpOnly: true });
  res.cookie(CSRF_COOKIE, csrfToken, { ...baseOptions, httpOnly: false });
  return csrfToken;
}

/**
 * Renewed session (sliding): new token, same CSRF value — requests already
 * in flight still carry the current one, and the front may hold it in
 * memory — with both cookies lasting as long as the new token.
 */
export function renewAuthCookies(res: Response, token: string, maxAgeMs: number, csrfToken: string | undefined): void {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions, maxAge: maxAgeMs, httpOnly: true });
  if (csrfToken) res.cookie(CSRF_COOKIE, csrfToken, { ...baseOptions, maxAge: maxAgeMs, httpOnly: false });
}

/**
 * Password accepted, second factor pending: drops any previous session and
 * sets the short-lived httpOnly 2FA-pending cookie instead. The CSRF cookie
 * is left untouched (the `/auth/mfa/*` calls are CSRF-checked).
 */
export function setMfaPendingCookie(res: Response, token: string): void {
  res.clearCookie(AUTH_COOKIE, {
    path: "/",
    sameSite: "lax",
    secure: isProduction,
    httpOnly: true,
  });
  res.cookie(MFA_COOKIE, token, {
    path: "/",
    sameSite: "strict",
    secure: isProduction,
    httpOnly: true,
    maxAge: MFA_PENDING_TTL_SECONDS * 1000,
  });
}

export function clearMfaPendingCookie(res: Response): void {
  res.clearCookie(MFA_COOKIE, {
    path: "/",
    sameSite: "strict",
    secure: isProduction,
    httpOnly: true,
  });
}

/**
 * `SameSite=Lax` (not Strict): the cookie must come back on the top-level
 * redirect from Google to the callback.
 */
const oauthCookieOptions: CookieOptions = {
  path: "/",
  sameSite: "lax",
  secure: isProduction,
  httpOnly: true,
};

export function setOAuthStateCookie(res: Response, token: string): void {
  res.cookie(OAUTH_COOKIE, token, {
    ...oauthCookieOptions,
    maxAge: OAUTH_STATE_TTL_SECONDS * 1000,
  });
}

export function clearOAuthStateCookie(res: Response): void {
  res.clearCookie(OAUTH_COOKIE, oauthCookieOptions);
}

/**
 * Response header telling the front that the session cookie it sent is no
 * longer valid (expired, revoked…) on a route that still answers without a
 * session (`optionalAuthenticate`): the visitor gets the public answer, and
 * the front must not keep showing them as signed in.
 */
export const SESSION_EXPIRED_HEADER = "X-Session-Expired";

/** Drops a dead session cookie (the CSRF cookie stays: it carries no session). */
export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, { path: "/", sameSite: "lax", secure: isProduction, httpOnly: true });
}

export function clearAuthCookies(res: Response): void {
  const clearOptions: CookieOptions = {
    path: "/",
    sameSite: "lax",
    secure: isProduction,
  };
  res.clearCookie(AUTH_COOKIE, { ...clearOptions, httpOnly: true });
  res.clearCookie(CSRF_COOKIE, { ...clearOptions, httpOnly: false });
}
