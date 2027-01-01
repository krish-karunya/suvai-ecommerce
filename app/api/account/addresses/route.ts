import { clearCookiesWhenEnded } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { addAddress } from "@/server/services/customer-account";
import { addressInputSchema, addressListSchema } from "@/shared/schemas/account";

/** API-025: saves a new address, up to 5 (FR-049, P-50). */
export const POST = route(
  { api: "API-025", body: addressInputSchema, onRefusal: clearCookiesWhenEnded("CUSTOMER") },
  async ({ request, body }) => {
    const { accountId } = await requireCustomer(request);
    const addresses = await addAddress(accountId, body);
    return Response.json(addressListSchema.parse({ addresses }), { status: 201 });
  },
);
