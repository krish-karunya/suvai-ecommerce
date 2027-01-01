import { setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { route } from "@/server/http/route";
import { signUpCustomer } from "@/server/services/customer-auth";
import { limitSuccesses } from "@/server/services/rate-limit";
import { meSchema, signUpSchema } from "@/shared/schemas/customer";

/** API-012: at most 5 new accounts an hour from one address (P-48). */
export const POST = route(
  { api: "API-012", body: signUpSchema, rateLimit: "signUpAttempt" },
  async ({ request, body, requestId }) => {
    const caller = { requestId, deviceLabel: deviceLabelOf(request) };
    const { customer, tokens } = await limitSuccesses("signUp", request, () => signUpCustomer(body, caller));
    const response = Response.json(meSchema.parse({ signedIn: true, customer }), { status: 201 });
    setSessionCookies(response.headers, "CUSTOMER", tokens);
    return response;
  },
);
