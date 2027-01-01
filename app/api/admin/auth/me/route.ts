import { requireAdmin } from "@/server/auth/guards";
import { AppError } from "@/server/errors";
import { route } from "@/server/http/route";
import { findAdmin } from "@/server/services/admin-auth";
import { adminResponseSchema } from "@/shared/schemas/admin";

export const GET = route({ api: "API-038" }, async ({ request }) => {
  const { accountId } = await requireAdmin(request, { allowPasswordChange: true });
  const admin = await findAdmin(accountId);
  if (!admin) {
    throw new AppError("SESSION_ENDED");
  }
  return Response.json(adminResponseSchema.parse({ admin }));
});
