import ms from "ms";
import { env } from "../config/env";

/**
 * Sliding sessions: a token is valid for `JWT_EXPIRES_IN`, and an active
 * session gets a fresh one once half of it has gone by — so someone working
 * is not signed out in the middle of a task — but never beyond
 * `SESSION_MAX_AGE` after the sign-in itself (`auth` claim, kept from token
 * to token): then the password, and the 2FA code for an admin, are asked
 * again. Times in seconds (JWT claims).
 */

function seconds(value: string, fallback: string): number {
  const parsed = ms(value as ms.StringValue);
  return Math.floor((typeof parsed === "number" && parsed > 0 ? parsed : ms(fallback as ms.StringValue)) / 1000);
}

/** Lifetime of one token. */
export const SESSION_TOKEN_SECONDS = seconds(env.JWT_EXPIRES_IN, "1d");
/** Longest session from the sign-in (never shorter than one token). */
export const SESSION_MAX_SECONDS = Math.max(SESSION_TOKEN_SECONDS, seconds(env.SESSION_MAX_AGE, "7d"));

export interface SessionTimes {
  /** Token issued at. */
  iat: number;
  /** Token expires at. */
  exp: number;
  /** Sign-in time (start of the session). */
  auth: number;
}

/** Expiry of a token issued `now` for a session opened at `auth`. */
export function sessionExpiry(
  auth: number,
  now: number,
  tokenSeconds = SESSION_TOKEN_SECONDS,
  maxSeconds = SESSION_MAX_SECONDS,
): number {
  return Math.min(now + tokenSeconds, auth + maxSeconds);
}

/**
 * New expiry when the token should be renewed now, else null: not before
 * half of its life, and only if it actually extends the session (the cap
 * reached, nothing is renewed any more).
 */
export function renewalExpiry(
  times: SessionTimes,
  now: number,
  tokenSeconds = SESSION_TOKEN_SECONDS,
  maxSeconds = SESSION_MAX_SECONDS,
): number | null {
  if (now - times.iat < tokenSeconds / 2) return null;
  const next = sessionExpiry(times.auth, now, tokenSeconds, maxSeconds);
  return next > times.exp ? next : null;
}
