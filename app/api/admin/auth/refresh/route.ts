import { ACCESS_TOKEN_SECONDS } from "@/server/auth/accounts";
import { clearCookiesWhenEnded, readCookie, REFRESH_COOKIE, setSessionCookies } from "@/server/auth/cookies";
import { refreshSession } from "@/server/auth/refresh";
import { route } from "@/server/http/route";
import { refreshResponseSchema } from "@/shared/schemas/admin";

export const POST = route(
  { api: "API-036", rateLimit: "refresh", onRefusal: clearCookiesWhenEnded("ADMIN") },
  async ({ request, requestId }) => {
    const tokens = await refreshSession("ADMIN", readCookie(request, REFRESH_COOKIE.ADMIN), requestId);
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_SECONDS * 1000).toISOString();
    const response = Response.json(refreshResponseSchema.parse({ expiresAt }));
    setSessionCookies(response.headers, "ADMIN", tokens);
    return response;
  },
);
