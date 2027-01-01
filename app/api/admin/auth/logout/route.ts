import { clearCookiesWhenEnded, clearSessionCookies } from "@/server/auth/cookies";
import { requireAdmin } from "@/server/auth/guards";
import { endSession } from "@/server/auth/refresh";
import { route } from "@/server/http/route";

export const POST = route(
  { api: "API-037", onRefusal: clearCookiesWhenEnded("ADMIN") },
  async ({ request }) => {
    await endSession(await requireAdmin(request, { allowPasswordChange: true }));
    const response = new Response(null, { status: 204 });
    clearSessionCookies(response.headers, "ADMIN");
    return response;
  },
);
