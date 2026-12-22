"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { onSessionEnd } from "@/services/apiClient";
import { authService } from "@/services/authService";
import { invalidateQueries } from "@/utils/queryCache";
import { setReturnPath } from "@/utils/returnPath";
import { SESSION_RECHECK_MS, isPrivatePath } from "@/utils/sessionEnd";
import type {
  AuthUser,
  Credentials,
  LoginStep,
  MfaEnrollment,
  RegisterInput,
} from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  /** True while the existing session is being checked on first load. */
  initializing: boolean;
  /**
   * The session ended on its own (expired, revoked…) while the user was
   * signed in — the login page says so. Reset by the next sign-in.
   */
  sessionExpired: boolean;
  /** `admin` or `super_admin`. */
  isAdmin: boolean;
  isSuperAdmin: boolean;
  /** Password step; admins then need {@link AuthContextValue.verifyMfa}. */
  login: (credentials: Credentials) => Promise<LoginStep>;
  /** First admin login: fetch the TOTP secret to scan. */
  startMfaEnrollment: () => Promise<MfaEnrollment>;
  /** Second step: opens the session; returns recovery codes on activation. */
  verifyMfa: (code: string) => Promise<string[] | undefined>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const toast = useToast();
  const { t } = useLanguage();
  /** Latest user, for the listeners below (registered once). */
  const userRef = useRef<AuthUser | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    // The session cookie (if any) is sent automatically.
    authService
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setInitializing(false));
  }, []);

  // The API says the session is gone (expired after JWT_EXPIRES_IN, password
  // reset, account deleted…) while the app still shows the user signed in:
  // sign them out here too — otherwise admin pages keep showing cached data,
  // and each action fails with « Session expirée » while the page seems to
  // work. On a private page its guard sends them to the login page, and they
  // come back here afterwards; on a public page they carry on as a visitor.
  useEffect(
    () =>
      onSessionEnd(() => {
        if (!userRef.current) return; // no session to lose (startup, login form…)
        userRef.current = null;
        const { pathname, search } = window.location;
        if (isPrivatePath(pathname)) setReturnPath(pathname + search);
        invalidateQueries(); // drafts, sales… an admin saw must not stay readable
        setSessionExpired(true);
        setUser(null);
      }),
    [],
  );

  // A tab left open (overnight…) is re-checked when it comes back to the
  // foreground, so an ended session shows at once rather than at the next
  // click. A failure goes through the listener above; a role change applies.
  useEffect(() => {
    let lastCheck = Date.now();
    const recheck = () => {
      if (document.visibilityState !== "visible" || !userRef.current) return;
      if (Date.now() - lastCheck < SESSION_RECHECK_MS) return;
      lastCheck = Date.now();
      authService
        .me()
        .then((fresh) => {
          const current = userRef.current;
          if (current && (fresh.id !== current.id || fresh.role !== current.role)) setUser(fresh);
        })
        .catch(() => undefined);
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
    };
  }, []);

  const login = useCallback(
    async (credentials: Credentials): Promise<LoginStep> => {
      const result = await authService.login(credentials);
      if ("mfaRequired" in result) {
        return {
          mfaRequired: true,
          enrollmentRequired: result.enrollmentRequired,
        };
      }
      setSessionExpired(false);
      setUser(result);
      toast.success(t.toasts.signedIn(result.firstName));
      return { mfaRequired: false };
    },
    [toast, t],
  );

  const startMfaEnrollment = useCallback(() => authService.mfaSetup(), []);

  const verifyMfa = useCallback(async (code: string) => {
    const { user: verified, recoveryCodes } = await authService.mfaVerify(code);
    setSessionExpired(false);
    setUser(verified);
    toast.success(t.toasts.signedIn(verified.firstName));
    return recoveryCodes;
  }, [toast, t]);

  const register = useCallback(async (input: RegisterInput) => {
    const created = await authService.register(input);
    setSessionExpired(false);
    setUser(created);
    toast.success(t.toasts.accountCreated(created.firstName));
  }, [toast, t]);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    toast.success(t.toasts.signedOut);
  }, [toast, t]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      initializing,
      sessionExpired,
      isAdmin: user?.role === "admin" || user?.role === "super_admin",
      isSuperAdmin: user?.role === "super_admin",
      login,
      startMfaEnrollment,
      verifyMfa,
      register,
      logout,
    }),
    [
      user,
      initializing,
      sessionExpired,
      login,
      startMfaEnrollment,
      verifyMfa,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
