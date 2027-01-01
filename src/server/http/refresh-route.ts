import { ACCESS_TOKEN_SECONDS, type AccountType } from "@/server/auth/accounts";
import { clearCookiesWhenEnded, readCookie, REFRESH_COOKIE, setSessionCookies } from "@/server/auth/cookies";
import { refreshSession } from "@/server/auth/refresh";
import { refreshResponseSchema } from "@/shared/schemas/session";

import { route } from "./route";

/** Exchanges the refresh cookie for new cookies (BR-040): API-014 for customers, API-036 for admins. */
export function refreshRoute(api: `API-${string}`, accountType: AccountType) {
  return route(
    { api, rateLimit: "refresh", onRefusal: clearCookiesWhenEnded(accountType) },
    async ({ request, requestId }) => {
      const token = readCookie(request, REFRESH_COOKIE[accountType]);
      const tokens = await refreshSession(accountType, token, requestId);
      const expiresAt = new Date(Date.now() + ACCESS_TOKEN_SECONDS * 1000).toISOString();
      const response = Response.json(refreshResponseSchema.parse({ expiresAt }));
      setSessionCookies(response.headers, accountType, tokens);
      return response;
    },
  );
}
