import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import {
  signAuthToken,
  signMfaPendingToken,
  signOAuthStateToken,
  verifyAuthToken,
  verifyMfaPendingToken,
  verifyOAuthStateToken,
} from "./jwt";

describe("signAuthToken / verifyAuthToken", () => {
  it("round-trips the user id and role", () => {
    const token = signAuthToken({ sub: 42, role: "admin" });
    const payload = verifyAuthToken(token);
    expect(payload).toEqual({
      sub: 42,
      role: "admin",
      mfa: false,
      iat: expect.any(Number),
      exp: expect.any(Number),
      auth: expect.any(Number),
    });
  });

  it("starts the session at sign-in and keeps that time when renewed", () => {
    const first = verifyAuthToken(signAuthToken({ sub: 1, role: "user" }));
    expect(first.auth).toBe(first.iat);
    const signedInLongAgo = first.iat! - 3 * 24 * 3600;
    const renewed = verifyAuthToken(signAuthToken({ sub: 1, role: "user", auth: signedInLongAgo }));
    expect(renewed.auth).toBe(signedInLongAgo);
    expect(renewed.exp! - renewed.iat!).toBeLessThanOrEqual(24 * 3600);
  });

  it("never outlives the session's maximum after sign-in", () => {
    const now = Math.floor(Date.now() / 1000);
    const nearlyOver = now - (7 * 24 * 3600 - 600); // signed in 7 days minus 10 min ago
    const { exp } = verifyAuthToken(signAuthToken({ sub: 1, role: "user", auth: nearlyOver }));
    expect(exp).toBe(nearlyOver + 7 * 24 * 3600);
  });

  it("exposes the issued-at time (seconds) used to revoke old sessions", () => {
    const before = Math.floor(Date.now() / 1000);
    const { iat } = verifyAuthToken(signAuthToken({ sub: 1, role: "user" }));
    expect(iat).toBeGreaterThanOrEqual(before);
    expect(iat).toBeLessThanOrEqual(Math.floor(Date.now() / 1000));
  });

  it("carries the second-factor flag when set", () => {
    const token = signAuthToken({ sub: 42, role: "admin", mfa: true });
    expect(verifyAuthToken(token).mfa).toBe(true);
  });

  it("never accepts a 2FA-pending token as a session", () => {
    expect(() => verifyAuthToken(signMfaPendingToken(42))).toThrow();
  });

  it("signs with HS256 only, matching what verify accepts", () => {
    const token = signAuthToken({ sub: 1, role: "user" });
    const header = JSON.parse(
      Buffer.from(token.split(".")[0], "base64url").toString("utf8"),
    );
    expect(header.alg).toBe("HS256");
  });

  it("rejects a token signed with a non-pinned algorithm, even with the right secret", () => {
    const hs384Token = jwt.sign(
      { role: "admin" },
      process.env.JWT_SECRET as string,
      { algorithm: "HS384", subject: "1" },
    );
    expect(() => verifyAuthToken(hs384Token)).toThrow();
  });

  it("rejects a token carrying an unknown role", () => {
    const badToken = jwt.sign(
      { role: "super_villain" },
      process.env.JWT_SECRET as string,
      { algorithm: "HS256", subject: "1" },
    );
    expect(() => verifyAuthToken(badToken)).toThrow();
  });

  it("rejects an expired token", () => {
    const expired = jwt.sign(
      { role: "user" },
      process.env.JWT_SECRET as string,
      { algorithm: "HS256", subject: "1", expiresIn: -10 },
    );
    expect(() => verifyAuthToken(expired)).toThrow(jwt.TokenExpiredError);
  });
});

describe("signMfaPendingToken / verifyMfaPendingToken", () => {
  it("round-trips the user id", () => {
    expect(verifyMfaPendingToken(signMfaPendingToken(7))).toBe(7);
  });

  it("rejects a session token", () => {
    const session = signAuthToken({ sub: 7, role: "admin" });
    expect(() => verifyMfaPendingToken(session)).toThrow();
  });
});

describe("signOAuthStateToken / verifyOAuthStateToken", () => {
  const payload = {
    state: "state-1",
    nonce: "nonce-1",
    codeVerifier: "verifier-1",
    locale: "en",
  };

  it("round-trips the attempt", () => {
    expect(verifyOAuthStateToken(signOAuthStateToken(payload))).toEqual(payload);
  });

  it("never grants a session, and is not a 2FA-pending token", () => {
    const token = signOAuthStateToken(payload);
    expect(() => verifyAuthToken(token)).toThrow();
    expect(() => verifyMfaPendingToken(token)).toThrow();
  });

  it("rejects a session token", () => {
    const session = signAuthToken({ sub: 7, role: "user" });
    expect(() => verifyOAuthStateToken(session)).toThrow();
  });
});
