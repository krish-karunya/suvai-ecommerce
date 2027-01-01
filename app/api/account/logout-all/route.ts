import { clearSessionCookies } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { logOutEverywhere } from "@/server/services/customer-account";

/** API-023: ends every session of the account, this one included (FR-048 AC-3). */
export const POST = route({ api: "API-023" }, async ({ request }) => {
  const { accountId } = await requireCustomer(request, { allowPasswordChange: true });
  await logOutEverywhere(accountId);
  const response = new Response(null, { status: 204 });
  clearSessionCookies(response.headers, "CUSTOMER");
  return response;
});
