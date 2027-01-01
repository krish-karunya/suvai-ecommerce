import { clearCookiesWhenEnded, clearSessionCookies } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { endSession } from "@/server/auth/refresh";
import { route } from "@/server/http/route";

export const POST = route(
  { api: "API-015", onRefusal: clearCookiesWhenEnded("CUSTOMER") },
  async ({ request }) => {
    await endSession(await requireCustomer(request, { allowPasswordChange: true }));
    const response = new Response(null, { status: 204 });
    clearSessionCookies(response.headers, "CUSTOMER");
    return response;
  },
);
