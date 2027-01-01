import { clearCookiesWhenEnded } from "@/server/auth/cookies";
import { optionalCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { findSignedInCustomer } from "@/server/services/customer-auth";
import { meSchema, type Me } from "@/shared/schemas/customer";

export const GET = route(
  { api: "API-016", onRefusal: clearCookiesWhenEnded("CUSTOMER") },
  async ({ request }) => {
    const identity = await optionalCustomer(request);
    const customer = identity && (await findSignedInCustomer(identity.accountId));
    const me: Me = customer ? { signedIn: true, customer } : { signedIn: false };
    return Response.json(meSchema.parse(me));
  },
);
