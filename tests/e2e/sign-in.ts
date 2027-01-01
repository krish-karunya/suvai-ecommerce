import { SignJWT } from "jose";

import { E2E_ADMIN } from "./accounts";
import { E2E_SIGNING_KEYS } from "./signing-keys";

import type { BrowserContext } from "@playwright/test";

const ROLES = {
  CUSTOMER: { cookie: "__Host-suvai_at", audience: "suvai-shop" },
  ADMIN: { cookie: "__Host-suvai_admin_at", audience: "suvai-admin" },
};

/**
 * Gives the browser a genuine access token without going through the log-in page. For
 * admins it belongs to the session that `server.mts` has put in the database.
 */
export async function signInAs(
  role: keyof typeof ROLES,
  context: BrowserContext,
  baseURL: string | undefined,
  lifetime = "15m",
): Promise<void> {
  const { cookie, audience } = ROLES[role];
  const [key] = E2E_SIGNING_KEYS;
  const token = await new SignJWT({ sid: E2E_ADMIN.sessionId, role })
    .setProtectedHeader({ alg: "HS256", kid: key!.kid })
    .setSubject(E2E_ADMIN.id)
    .setIssuer("suvai")
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(lifetime)
    .sign(new TextEncoder().encode(key!.secret));
  // Secure cookies can only be set for https; browsers then send them to http://localhost as well.
  const url = baseURL!.replace(/^http:/, "https:");
  await context.addCookies([
    { name: cookie, value: token, url, secure: true, httpOnly: true, sameSite: "Lax" },
  ]);
}
