import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import type { User } from "../entities/User";
import { userRepository } from "../repositories/user.repository";
import { authenticate, hasRole, optionalAuthenticate } from "./authenticate";
import { AUTH_COOKIE, CSRF_COOKIE, SESSION_EXPIRED_HEADER } from "../utils/cookies";
import { verifyAuthToken } from "../utils/jwt";

describe("hasRole", () => {
  it("lets a role satisfy its own minimum", () => {
    expect(hasRole("admin", "admin")).toBe(true);
  });

  it("lets a higher-ranked role satisfy a lower minimum (super_admin passes admin-only gates)", () => {
    expect(hasRole("super_admin", "admin")).toBe(true);
  });

  it("rejects a lower-ranked role", () => {
    expect(hasRole("user", "admin")).toBe(false);
    expect(hasRole("admin", "super_admin")).toBe(false);
  });

  it("rejects an anonymous caller (no role)", () => {
    expect(hasRole(undefined, "user")).toBe(false);
  });
});

describe("optionalAuthenticate", () => {
  const run = async (cookies: Record<string, string>) => {
    const req = { cookies, headers: {} } as unknown as Request;
    const res = { setHeader: vi.fn(), clearCookie: vi.fn() };
    const next = vi.fn() as NextFunction;
    await optionalAuthenticate(req, res as unknown as Response, next);
    return { req, res, next };
  };

  it("leaves a visitor without a session anonymous, without any signal", async () => {
    const { req, res, next } = await run({});
    expect(req.user).toBeUndefined();
    expect(res.setHeader).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it("answers a dead session anonymously but reports it and drops its cookie", async () => {
    const { req, res, next } = await run({ [AUTH_COOKIE]: "expired.or.forged" });
    expect(req.user).toBeUndefined();
    expect(res.setHeader).toHaveBeenCalledWith(SESSION_EXPIRED_HEADER, "1");
    expect(res.clearCookie).toHaveBeenCalledWith(AUTH_COOKIE, expect.objectContaining({ httpOnly: true }));
    expect(next).toHaveBeenCalledOnce();
  });
});

describe("authenticate — sliding session", () => {
  const HOUR = 3600;
  const token = (ageSeconds: number, signedInAgo = ageSeconds) => {
    const now = Math.floor(Date.now() / 1000);
    const iat = now - ageSeconds;
    return jwt.sign(
      { role: "admin", mfa: true, auth: now - signedInAgo, iat, exp: iat + 24 * HOUR },
      env.JWT_SECRET,
      { algorithm: "HS256", subject: "7" },
    );
  };
  const run = async (value: string) => {
    vi.spyOn(userRepository, "findById").mockResolvedValue({ id: 7, role: "admin", passwordChangedAt: null } as User);
    const req = { cookies: { [AUTH_COOKIE]: value, [CSRF_COOKIE]: "csrf-value" }, headers: {} } as unknown as Request;
    const res = { cookie: vi.fn(), setHeader: vi.fn(), clearCookie: vi.fn() };
    const next = vi.fn() as NextFunction;
    await authenticate(req, res as unknown as Response, next);
    expect(next).toHaveBeenCalledOnce();
    return res.cookie.mock.calls as [string, string, { maxAge: number }][];
  };

  it("leaves a young token alone", async () => {
    expect(await run(token(2 * HOUR))).toEqual([]);
  });

  it("renews a token past half its life, same sign-in, 2FA proof and CSRF value", async () => {
    const calls = await run(token(13 * HOUR, 3 * 24 * HOUR));
    const auth = calls.find(([name]) => name === AUTH_COOKIE)!;
    const renewed = verifyAuthToken(auth[1]);
    expect(renewed.mfa).toBe(true);
    expect(renewed.auth).toBe(Math.floor(Date.now() / 1000) - 3 * 24 * HOUR);
    expect(renewed.exp! - renewed.iat!).toBe(24 * HOUR);
    expect(calls.find(([name]) => name === CSRF_COOKIE)?.[1]).toBe("csrf-value");
  });

  it("stops renewing once the 7-day cap is reached", async () => {
    // signed in 6.5 days ago: the token ends at the cap and is not renewed again
    const calls = await run(token(13 * HOUR, 7 * 24 * HOUR - 11 * HOUR));
    expect(calls).toEqual([]);
  });
});
