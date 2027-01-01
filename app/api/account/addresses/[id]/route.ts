import { clearCookiesWhenEnded } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { deleteAddress, updateAddress } from "@/server/services/customer-account";
import { addressIdParamsSchema, addressInputSchema, addressListSchema } from "@/shared/schemas/account";

const onRefusal = clearCookiesWhenEnded("CUSTOMER");

/** API-026: edits a saved address; placed orders keep their own copy (BR-014). */
export const PATCH = route(
  { api: "API-026", params: addressIdParamsSchema, body: addressInputSchema, onRefusal },
  async ({ request, params, body }) => {
    const { accountId } = await requireCustomer(request);
    const addresses = await updateAddress(accountId, params.id, body);
    return Response.json(addressListSchema.parse({ addresses }));
  },
);

/** API-027. */
export const DELETE = route(
  { api: "API-027", params: addressIdParamsSchema, onRefusal },
  async ({ request, params }) => {
    const { accountId } = await requireCustomer(request);
    await deleteAddress(accountId, params.id);
    return new Response(null, { status: 204 });
  },
);
