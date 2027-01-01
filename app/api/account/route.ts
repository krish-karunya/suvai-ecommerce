import { clearSessionCookies, clearCookiesWhenEnded } from "@/server/auth/cookies";
import { requireCustomer } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { deleteAccount, getAccount, updateProfile } from "@/server/services/customer-account";
import { accountSchema, deleteAccountSchema, profileUpdateSchema } from "@/shared/schemas/account";

const onRefusal = clearCookiesWhenEnded("CUSTOMER");

/** API-020: profile, sign-in methods and saved addresses (FR-049). */
export const GET = route({ api: "API-020", onRefusal }, async ({ request }) => {
  const { accountId } = await requireCustomer(request);
  return Response.json(accountSchema.parse(await getAccount(accountId)));
});

/** API-021: the name. The mobile number is changed only by the shop (P-53). */
export const PATCH = route(
  { api: "API-021", body: profileUpdateSchema, onRefusal },
  async ({ request, body }) => {
    const { accountId } = await requireCustomer(request);
    return Response.json(accountSchema.parse(await updateProfile(accountId, body)));
  },
);

/** API-024: deletes the account after the password or a fresh Google sign-in (FR-051). */
export const DELETE = route(
  { api: "API-024", body: deleteAccountSchema, rateLimit: "signIn", onRefusal },
  async ({ request, body, requestId }) => {
    const { accountId } = await requireCustomer(request);
    await deleteAccount(accountId, body, { requestId });
    const response = new Response(null, { status: 204 });
    clearSessionCookies(response.headers, "CUSTOMER");
    return response;
  },
);
