import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { deleteDeliveryArea, updateDeliveryArea } from "@/server/services/delivery-areas";
import {
  deliveryAreaIdParamsSchema,
  deliveryAreaSchema,
  deliveryAreaUpdateSchema,
} from "@/shared/schemas/settings";

/** API-048: changes apply to new checkouts only (BR-014). */
export const PATCH = route(
  { api: "API-048", params: deliveryAreaIdParamsSchema, body: deliveryAreaUpdateSchema },
  async ({ request, params, body, requestId }) => {
    const { accountId } = await requireAdmin(request);
    const area = await updateDeliveryArea(params.id, body, { adminId: accountId, requestId });
    return Response.json(deliveryAreaSchema.parse(area));
  },
);

/** API-049: 409 IN_USE once an order or a saved address uses the area. */
export const DELETE = route(
  { api: "API-049", params: deliveryAreaIdParamsSchema },
  async ({ request, params, requestId }) => {
    const { accountId } = await requireAdmin(request);
    await deleteDeliveryArea(params.id, { adminId: accountId, requestId });
    return new Response(null, { status: 204 });
  },
);
