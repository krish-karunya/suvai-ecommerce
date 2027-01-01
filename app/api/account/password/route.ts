import { clearCookiesWhenEnded } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { changePassword } from "@/server/services/customer-account";
import { passwordChangeSchema } from "@/shared/schemas/account";
import { okResponseSchema } from "@/shared/schemas/admin";

/**
 * API-022: change the password, set a first one (Google-only accounts), or replace a
 * temporary one from the shop, which is why it works while a change is required (FR-050).
 */
export const POST = route(
  {
    api: "API-022",
    body: passwordChangeSchema,
    rateLimit: "signIn",
    onRefusal: clearCookiesWhenEnded("CUSTOMER"),
  },
  async ({ request, body, requestId }) => {
    const identity = await requireCustomer(request, { allowPasswordChange: true });
    await changePassword(identity, body, { requestId });
    return Response.json(okResponseSchema.parse({ ok: true }));
  },
);
