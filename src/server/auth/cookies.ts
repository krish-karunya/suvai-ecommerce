import type { AppError } from "@/server/errors";

import { SESSION_RULES, type AccountType } from "./accounts";

/**
 * The browser enforces the prefixes: "__Host-" cookies can only be set by this exact
 * site, and "__Secure-" ones only over HTTPS (http://localhost counts as secure).
 */
export const ACCESS_COOKIE: Record<AccountType, string> = {
  CUSTOMER: "__Host-suvai_at",
  ADMIN: "__Host-suvai_admin_at",
};
export const REFRESH_COOKIE: Record<AccountType, string> = {
  CUSTOMER: "__Secure-suvai_rt",
  ADMIN: "__Secure-suvai_admin_rt",
};
/** Refresh tokens are sent to the sign-in endpoints only. */
const REFRESH_PATH: Record<AccountType, string> = {
  CUSTOMER: "/api/auth",
  ADMIN: "/api/admin/auth",
};

export interface SessionTokens {
  accessToken: string;
  /** Absent when another tab has just received the new one (BR-040). */
  refreshToken?: string | undefined;
}

function accessCookie(accountType: AccountType, value: string, maxAge: number): string {
  return `${ACCESS_COOKIE[accountType]}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function refreshCookie(accountType: AccountType, value: string, maxAge: number): string {
  const path = REFRESH_PATH[accountType];
  return `${REFRESH_COOKIE[accountType]}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

/**
 * Adds the sign-in cookies. Page scripts can't read either of them. The access cookie
 * outlives its 15-minute token on purpose: an expired token tells the server that a
 * refresh may help, while no token means signed out.
 */
export function setSessionCookies(headers: Headers, accountType: AccountType, tokens: SessionTokens): void {
  const { idleSeconds } = SESSION_RULES[accountType];
  headers.append("Set-Cookie", accessCookie(accountType, tokens.accessToken, idleSeconds));
  if (tokens.refreshToken !== undefined) {
    headers.append("Set-Cookie", refreshCookie(accountType, tokens.refreshToken, idleSeconds));
  }
}

export function clearSessionCookies(headers: Headers, accountType: AccountType): void {
  headers.append("Set-Cookie", accessCookie(accountType, "", 0));
  headers.append("Set-Cookie", refreshCookie(accountType, "", 0));
}

/** For `route()`: takes the cookies away once the session behind them has ended. */
export function clearCookiesWhenEnded(accountType: AccountType) {
  return (error: AppError, headers: Headers): void => {
    if (error.code === "SESSION_ENDED") {
      clearSessionCookies(headers, accountType);
    }
  };
}

export function readCookie(request: Request, name: string): string | undefined {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const [key, ...value] = part.split("=");
    if (key?.trim() === name) {
      return value.join("=").trim() || undefined;
    }
  }
  return undefined;
}
