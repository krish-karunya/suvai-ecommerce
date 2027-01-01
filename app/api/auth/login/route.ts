import { setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { route } from "@/server/http/route";
import { signInCustomer } from "@/server/services/customer-auth";
import { loginSchema, meSchema } from "@/shared/schemas/customer";

export const POST = route(
  { api: "API-013", body: loginSchema, rateLimit: "signIn" },
  async ({ request, body, requestId }) => {
    const caller = { requestId, deviceLabel: deviceLabelOf(request) };
    const { customer, tokens } = await signInCustomer(body, caller);
    const response = Response.json(meSchema.parse({ signedIn: true, customer }));
    setSessionCookies(response.headers, "CUSTOMER", tokens);
    return response;
  },
);
