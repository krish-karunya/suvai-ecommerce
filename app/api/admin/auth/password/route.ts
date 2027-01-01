import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { changeAdminPassword } from "@/server/services/admin-auth";
import { changeAdminPasswordSchema, okResponseSchema } from "@/shared/schemas/admin";

export const POST = route(
  { api: "API-039", body: changeAdminPasswordSchema },
  async ({ request, body, requestId }) => {
    const identity = await requireAdmin(request, { allowPasswordChange: true });
    await changeAdminPassword(identity, body, { requestId });
    return Response.json(okResponseSchema.parse({ ok: true }));
  },
);
