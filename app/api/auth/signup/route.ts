import { setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { route } from "@/server/http/route";
import { signUpCustomer } from "@/server/services/customer-auth";
import { meSchema, signUpSchema } from "@/shared/schemas/customer";

export const POST = route(
  { api: "API-012", body: signUpSchema, rateLimit: "signUp" },
  async ({ request, body, requestId }) => {
    const caller = { requestId, deviceLabel: deviceLabelOf(request) };
    const { customer, tokens } = await signUpCustomer(body, caller);
    const response = Response.json(meSchema.parse({ signedIn: true, customer }), { status: 201 });
    setSessionCookies(response.headers, "CUSTOMER", tokens);
    return response;
  },
);
