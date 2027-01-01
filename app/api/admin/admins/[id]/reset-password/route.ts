import { requireAdmin } from "@/server/auth/guards";
import { AppError } from "@/server/errors";
import { route } from "@/server/http/route";
import { resetAdminPassword } from "@/server/services/admin-accounts";
import { adminIdParamsSchema, temporaryPasswordSchema } from "@/shared/schemas/admin";

export const POST = route(
  { api: "API-043", params: adminIdParamsSchema },
  async ({ request, params, requestId }) => {
    const { accountId } = await requireAdmin(request);
    if (params.id === accountId) {
      // Your own password is changed with the current one (API-039), not reset.
      throw new AppError("FORBIDDEN");
    }
    const temporaryPassword = await resetAdminPassword(params, { adminId: accountId, requestId });
    return Response.json(temporaryPasswordSchema.parse({ temporaryPassword }));
  },
);
