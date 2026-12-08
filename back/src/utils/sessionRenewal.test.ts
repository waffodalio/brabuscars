import { describe, expect, it } from "vitest";
import { renewalExpiry, sessionExpiry } from "./sessionRenewal";

const H = 3600;
const DAY = 24 * H;
const TOKEN = DAY;
const MAX = 7 * DAY;

describe("sessionExpiry", () => {
  it("is one token lifetime, capped at the session's maximum", () => {
    expect(sessionExpiry(0, 0, TOKEN, MAX)).toBe(DAY);
    expect(sessionExpiry(0, 6.5 * DAY, TOKEN, MAX)).toBe(7 * DAY);
  });
});

describe("renewalExpiry", () => {
  const signedIn = { iat: 0, exp: DAY, auth: 0 };

  it("waits for half the token's life", () => {
    expect(renewalExpiry(signedIn, 11 * H, TOKEN, MAX)).toBeNull();
    expect(renewalExpiry(signedIn, 12 * H, TOKEN, MAX)).toBe(12 * H + DAY);
  });

  it("keeps the sign-in time: never past the maximum", () => {
    const renewed = { iat: 6 * DAY, exp: 7 * DAY, auth: 0 };
    expect(renewalExpiry(renewed, 6.5 * DAY, TOKEN, MAX)).toBeNull(); // already ends at the cap
    const earlier = { iat: 5.5 * DAY, exp: 6.5 * DAY, auth: 0 };
    expect(renewalExpiry(earlier, 6.2 * DAY, TOKEN, MAX)).toBe(7 * DAY);
  });
});
