import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { getAdminSettings, updateSettings } from "@/server/services/shop-settings";
import { adminSettingsSchema, settingsPatchSchema } from "@/shared/schemas/settings";

/** API-044: every setting, with the version to send back when saving. */
export const GET = route({ api: "API-044" }, async ({ request }) => {
  await requireAdmin(request);
  return Response.json(adminSettingsSchema.parse(await getAdminSettings()));
});

/** API-045: saves one or more sections; 409 CONFLICT when someone saved in between. */
export const PATCH = route(
  { api: "API-045", body: settingsPatchSchema },
  async ({ request, body, requestId }) => {
    const { accountId } = await requireAdmin(request);
    return Response.json(
      adminSettingsSchema.parse(await updateSettings(body, { adminId: accountId, requestId })),
    );
  },
);
