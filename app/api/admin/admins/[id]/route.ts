import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { setAdminActive } from "@/server/services/admin-accounts";
import { adminAccountSchema, adminIdParamsSchema, updateAdminSchema } from "@/shared/schemas/admin";

export const PATCH = route(
  { api: "API-042", params: adminIdParamsSchema, body: updateAdminSchema },
  async ({ request, params, body, requestId }) => {
    const { accountId } = await requireAdmin(request);
    const account = await setAdminActive(params.id, body, { adminId: accountId, requestId });
    return Response.json(adminAccountSchema.parse(account));
  },
);
