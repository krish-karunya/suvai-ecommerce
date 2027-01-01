import { z } from "zod";

import { setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import {
  clearFlowCookie,
  clearPendingCookie,
  finishGoogleCallback,
  issueGoogleReauth,
  readFlowReturnTo,
  setPendingCookie,
} from "@/server/auth/google";
import { AppError } from "@/server/errors";
import { route, type RouteInput } from "@/server/http/route";
import { findGoogleAccountId, signInWithGoogle } from "@/server/services/customer-google";
import { CHANGE_PASSWORD_PATH, GOOGLE_SIGN_UP_PATH } from "@/shared/paths";

/** Repeated or overlong values count as missing, so they lead back to the log-in page too. */
const answerText = (max: number) => z.string().max(max).optional().catch(undefined);

/** Google adds parameters of its own (scope, authuser, prompt…), so unknown ones are allowed. */
const querySchema = z.looseObject({
  code: answerText(2000),
  state: answerText(200),
  error: answerText(200),
});

type CallbackInput = RouteInput<undefined, z.infer<typeof querySchema>, undefined>;

/**
 * Google sends the visitor back here (API-018). Every outcome is a redirect: a known
 * account is signed in, a new one goes on to add its mobile number, and anything wrong
 * goes back to the log-in page with nothing created or changed (FR-047 AC-3).
 */
export const GET = route({ api: "API-018", query: querySchema }, async (input) => {
  try {
    return await answerVisitor(input);
  } catch (error) {
    // This is a page the visitor is looking at, so a fault of ours can't be shown as JSON.
    input.log.error({ err: error }, "google sign-in failed");
    const headers = new Headers();
    clearFlowCookie(headers);
    return redirect(loginWithError("google", "/"), headers);
  }
});

async function answerVisitor({ request, query, requestId, log }: CallbackInput): Promise<Response> {
  const headers = new Headers();
  clearFlowCookie(headers);

  if (query.code === undefined || query.state === undefined) {
    // "access_denied" when the visitor closed Google's page.
    const returnTo = (await readFlowReturnTo(request)) ?? "/";
    const reason = query.error === "access_denied" ? "google-cancelled" : "google";
    return redirect(loginWithError(reason, returnTo), headers);
  }

  const answer = await finishGoogleCallback(request, { code: query.code, state: query.state });
  if (!answer.ok) {
    log.warn({ reason: answer.reason }, "google sign-in refused");
    return redirect(loginWithError("google", "/"), headers);
  }

  if (answer.reauth) {
    // Only a confirmation before deleting the account: no session starts. The proof goes
    // in the fragment, which the browser never sends to a server or writes to a log.
    const customerId = await findGoogleAccountId(answer.profile.googleId);
    const proof = customerId === null ? "failed" : await issueGoogleReauth(customerId);
    return redirect(`${answer.returnTo}#reauth=${proof}`, headers);
  }

  try {
    const outcome = await signInWithGoogle(answer.profile, {
      requestId,
      deviceLabel: deviceLabelOf(request),
    });
    if (outcome.status === "NEW") {
      await setPendingCookie(headers, { ...answer.profile, returnTo: answer.returnTo });
      return redirect(GOOGLE_SIGN_UP_PATH, headers);
    }
    const { customer, tokens } = outcome.signedIn;
    setSessionCookies(headers, "CUSTOMER", tokens);
    clearPendingCookie(headers);
    return redirect(customer.mustChangePassword ? CHANGE_PASSWORD_PATH : answer.returnTo, headers);
  } catch (error) {
    if (error instanceof AppError && error.code === "ACCOUNT_DISABLED") {
      return redirect(loginWithError("disabled", "/"), headers);
    }
    throw error;
  }
}

function loginWithError(reason: string, returnTo: string): string {
  const back = returnTo === "/" ? "" : `&returnTo=${encodeURIComponent(returnTo)}`;
  return `/login?error=${reason}${back}`;
}

function redirect(location: string, headers: Headers): Response {
  headers.set("Location", location);
  return new Response(null, { status: 302, headers });
}
