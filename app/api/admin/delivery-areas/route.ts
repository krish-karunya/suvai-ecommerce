import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { createDeliveryArea, listDeliveryAreas } from "@/server/services/delivery-areas";
import {
  deliveryAreaInputSchema,
  deliveryAreaListSchema,
  deliveryAreaSchema,
} from "@/shared/schemas/settings";

/** API-046 (FR-025). */
export const GET = route({ api: "API-046" }, async ({ request }) => {
  await requireAdmin(request);
  return Response.json(deliveryAreaListSchema.parse({ items: await listDeliveryAreas() }));
});

/** API-047. */
export const POST = route(
  { api: "API-047", body: deliveryAreaInputSchema },
  async ({ request, body, requestId }) => {
    const { accountId } = await requireAdmin(request);
    const area = await createDeliveryArea(body, { adminId: accountId, requestId });
    return Response.json(deliveryAreaSchema.parse(area), { status: 201 });
  },
);
