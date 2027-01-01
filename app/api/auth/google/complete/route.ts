import { readCookie, setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { clearPendingCookie, PENDING_COOKIE, readPendingSignUp } from "@/server/auth/google";
import { AppError } from "@/server/errors";
import { route } from "@/server/http/route";
import { completeGoogleSignUp } from "@/server/services/customer-google";
import { googleCompleteSchema, meSchema } from "@/shared/schemas/customer";

/**
 * The first Google sign-in, with the customer's mobile number (API-019, FR-047 step 4).
 * Needs the 10-minute note that the callback left; without it, 401 SESSION_ENDED.
 */
export const POST = route(
  { api: "API-019", body: googleCompleteSchema, rateLimit: "signIn" },
  async ({ request, body, requestId }) => {
    const pending = await readPendingSignUp(readCookie(request, PENDING_COOKIE));
    if (!pending) {
      throw new AppError("SESSION_ENDED");
    }
    const caller = { requestId, deviceLabel: deviceLabelOf(request) };
    const { signedIn, created } = await completeGoogleSignUp(body, pending, caller);
    const response = Response.json(meSchema.parse({ signedIn: true, customer: signedIn.customer }), {
      status: created ? 201 : 200,
    });
    setSessionCookies(response.headers, "CUSTOMER", signedIn.tokens);
    clearPendingCookie(response.headers);
    return response;
  },
);
