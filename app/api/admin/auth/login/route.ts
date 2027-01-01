import { setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { route } from "@/server/http/route";
import { signInAdmin } from "@/server/services/admin-auth";
import { adminLoginSchema, adminResponseSchema } from "@/shared/schemas/admin";

export const POST = route(
  { api: "API-035", body: adminLoginSchema, rateLimit: "adminSignIn" },
  async ({ request, body, requestId }) => {
    const deviceLabel = deviceLabelOf(request);
    const { admin, tokens } = await signInAdmin(body, { requestId, deviceLabel });
    const response = Response.json(adminResponseSchema.parse({ admin }));
    setSessionCookies(response.headers, "ADMIN", tokens);
    return response;
  },
);
