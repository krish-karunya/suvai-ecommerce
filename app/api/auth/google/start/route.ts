import { z } from "zod";

import { startGoogleSignIn } from "@/server/auth/google";
import { route } from "@/server/http/route";
import { safeReturnTo } from "@/shared/return-to";

const querySchema = z.strictObject({
  returnTo: z.string().max(500).optional(),
  /** Confirms who the customer is before deleting the account, without a new session (FR-051). */
  reauth: z.literal("1").optional(),
});

/** Sends the visitor to Google with PKCE, state and nonce (API-017, FR-047, ADR-018). */
export const GET = route({ api: "API-017", query: querySchema }, async ({ query }) => {
  const returnTo = safeReturnTo(query.returnTo, "/");
  const start = await startGoogleSignIn(returnTo, { reauth: query.reauth === "1" });
  if (!start) {
    // Environments without a Google client offer mobile and password only (architecture §8).
    return redirect(`/login?error=google-unavailable${returnToParam(returnTo)}`);
  }
  const response = redirect(start.url.toString());
  response.headers.append("Set-Cookie", start.cookie);
  return response;
});

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

function returnToParam(returnTo: string): string {
  return returnTo === "/" ? "" : `&returnTo=${encodeURIComponent(returnTo)}`;
}
