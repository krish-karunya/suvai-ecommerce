import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { createAdmin, listAdmins } from "@/server/services/admin-accounts";
import { adminAccountSchema, adminListSchema, createAdminSchema } from "@/shared/schemas/admin";

export const GET = route({ api: "API-040" }, async ({ request }) => {
  const { accountId } = await requireAdmin(request);
  return Response.json(adminListSchema.parse({ items: await listAdmins({ adminId: accountId }) }));
});

export const POST = route(
  { api: "API-041", body: createAdminSchema },
  async ({ request, body, requestId }) => {
    const { accountId } = await requireAdmin(request);
    const account = await createAdmin(body, { adminId: accountId, requestId });
    return Response.json(adminAccountSchema.parse(account), { status: 201 });
  },
);
