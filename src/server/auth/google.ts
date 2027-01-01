import { timingSafeEqual } from "node:crypto";

import { Google, generateCodeVerifier, generateState } from "arctic";
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";
import { z } from "zod";

import { getEnv } from "@/server/env";

import { readCookie } from "./cookies";
import { readStepToken, signStepToken } from "./tokens";

/**
 * "Continue with Google" (FR-047, ADR-018): the authorization code flow with PKCE, state
 * and nonce, and the check of Google's ID token. Only the basic scopes are asked for, so
 * Google shares the account ID, name and email and nothing else.
 */

const SCOPES = ["openid", "email", "profile"];
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const GOOGLE_KEYS_URL = new URL("https://www.googleapis.com/oauth2/v3/certs");
export const CALLBACK_PATH = "/api/auth/google/callback";

/** The round trip to Google, and the wait for the mobile number (architecture §6.2). */
const FLOW_SECONDS = 10 * 60;
export const PENDING_SECONDS = 10 * 60;

const FLOW_AUDIENCE = "suvai-google-flow";
const PENDING_AUDIENCE = "suvai-google-pending";
const REAUTH_AUDIENCE = "suvai-google-reauth";
/** A fresh Google sign-in confirms a deletion for 5 minutes (FR-051). */
const REAUTH_SECONDS = 5 * 60;

/** Sent only to the Google endpoints. */
const FLOW_COOKIE = "__Secure-suvai_google_flow";
const FLOW_COOKIE_PATH = "/api/auth/google";
/** Read by the "One last step" page and by API-019, so it needs the whole site. */
export const PENDING_COOKIE = "__Host-suvai_google_pending";

const flowSchema = z.object({
  state: z.string().min(1),
  verifier: z.string().min(1),
  nonce: z.string().min(1),
  returnTo: z.string(),
  /** "1" when the sign-in only confirms who the customer is, before deleting the account. */
  reauth: z.enum(["0", "1"]),
});

const idTokenSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.email(),
  email_verified: z.literal(true),
  nonce: z.string(),
  name: z.string().optional(),
});

/** What SUVAI keeps from a Google account (FR-047 rules). */
export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
}

const pendingSchema = z.object({
  googleId: z.string().min(1),
  email: z.email(),
  name: z.string(),
  returnTo: z.string(),
});
export type PendingGoogleSignUp = z.infer<typeof pendingSchema>;

/** Null when this environment has no Google client (architecture §8). */
function googleClient(): { google: Google; clientId: string } | null {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SITE_URL } = getEnv();
  if (GOOGLE_CLIENT_ID === undefined || GOOGLE_CLIENT_SECRET === undefined) {
    return null;
  }
  const google = new Google(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, `${SITE_URL}${CALLBACK_PATH}`);
  return { google, clientId: GOOGLE_CLIENT_ID };
}

export function isGoogleConfigured(): boolean {
  return googleClient() !== null;
}

/**
 * Google's page to send the visitor to, and the cookie that remembers what was asked for.
 * Null when Google sign-in is not set up here.
 */
export async function startGoogleSignIn(
  returnTo: string,
  { reauth = false }: { reauth?: boolean } = {},
): Promise<{ url: URL; cookie: string } | null> {
  const client = googleClient();
  if (!client) {
    return null;
  }
  const flow = {
    state: generateState(),
    verifier: generateCodeVerifier(),
    nonce: generateState(),
    returnTo,
    reauth: reauth ? "1" : "0",
  };
  const url = client.google.createAuthorizationURL(flow.state, flow.verifier, SCOPES);
  url.searchParams.set("nonce", flow.nonce);
  url.searchParams.set("prompt", "select_account");
  const token = await signStepToken(flow, FLOW_AUDIENCE, FLOW_SECONDS);
  return { url, cookie: flowCookie(token, FLOW_SECONDS) };
}

/** The page to return to, from the flow cookie; null when there is no valid one. */
export async function readFlowReturnTo(request: Request): Promise<string | null> {
  const flow = await readStepToken(readCookie(request, FLOW_COOKIE), FLOW_AUDIENCE, flowSchema);
  return flow?.returnTo ?? null;
}

export type GoogleCallbackResult =
  | { ok: true; profile: GoogleProfile; returnTo: string; reauth: boolean }
  | {
      ok: false;
      reason: "NOT_CONFIGURED" | "NO_FLOW" | "STATE_MISMATCH" | "EXCHANGE_FAILED" | "BAD_ID_TOKEN";
    };

/**
 * Checks Google's answer: the state matches the flow cookie, the code can be exchanged
 * with our PKCE verifier, and the ID token is genuine (signature, issuer, audience, expiry,
 * nonce, verified email). Nothing is created or changed here (FR-047 AC-3).
 */
export async function finishGoogleCallback(
  request: Request,
  answer: { code: string; state: string },
  keys: JWTVerifyGetKey = googleKeys(),
): Promise<GoogleCallbackResult> {
  const client = googleClient();
  if (!client) {
    return { ok: false, reason: "NOT_CONFIGURED" };
  }
  const flow = await readStepToken(readCookie(request, FLOW_COOKIE), FLOW_AUDIENCE, flowSchema);
  if (!flow) {
    return { ok: false, reason: "NO_FLOW" };
  }
  if (!sameText(flow.state, answer.state)) {
    return { ok: false, reason: "STATE_MISMATCH" };
  }

  let idToken: string;
  try {
    idToken = (await client.google.validateAuthorizationCode(answer.code, flow.verifier)).idToken();
  } catch {
    // Google's reason (expired or reused code, network) is not the visitor's business.
    return { ok: false, reason: "EXCHANGE_FAILED" };
  }

  const claims = await checkIdToken(idToken, client.clientId, keys);
  if (!claims || !sameText(claims.nonce, flow.nonce)) {
    return { ok: false, reason: "BAD_ID_TOKEN" };
  }
  return {
    ok: true,
    profile: { googleId: claims.sub, email: claims.email, name: claims.name ?? "" },
    returnTo: flow.returnTo,
    reauth: flow.reauth === "1",
  };
}

async function checkIdToken(idToken: string, clientId: string, keys: JWTVerifyGetKey) {
  try {
    const { payload } = await jwtVerify(idToken, keys, {
      algorithms: ["RS256"],
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
      requiredClaims: ["exp", "iat", "sub"],
    });
    return idTokenSchema.safeParse(payload).data ?? null;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      return null;
    }
    throw error;
  }
}

let cachedKeys: JWTVerifyGetKey | undefined;

/** Google's published signing keys, fetched when needed and kept in memory. */
function googleKeys(): JWTVerifyGetKey {
  cachedKeys ??= createRemoteJWKSet(GOOGLE_KEYS_URL);
  return cachedKeys;
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function flowCookie(value: string, maxAge: number): string {
  return `${FLOW_COOKIE}=${value}; Path=${FLOW_COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

/** The flow cookie is used once, whatever the outcome. */
export function clearFlowCookie(headers: Headers): void {
  headers.append("Set-Cookie", flowCookie("", 0));
}

/** Remembers a first-time Google account while the customer adds a mobile number (API-018). */
export async function setPendingCookie(headers: Headers, pending: PendingGoogleSignUp): Promise<void> {
  const token = await signStepToken({ ...pending }, PENDING_AUDIENCE, PENDING_SECONDS);
  headers.append("Set-Cookie", pendingCookie(token, PENDING_SECONDS));
}

export function clearPendingCookie(headers: Headers): void {
  headers.append("Set-Cookie", pendingCookie("", 0));
}

/** The first-time Google account waiting for its mobile number; null when it has expired. */
export async function readPendingSignUp(token: string | undefined): Promise<PendingGoogleSignUp | null> {
  return readStepToken(token, PENDING_AUDIENCE, pendingSchema);
}

function pendingCookie(value: string, maxAge: number): string {
  return `${PENDING_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

/** Proof of a fresh Google sign-in to the account, for deleting it (API-024, FR-051). */
export async function issueGoogleReauth(customerId: string): Promise<string> {
  return signStepToken({ customerId }, REAUTH_AUDIENCE, REAUTH_SECONDS);
}

/** The account a reauth token was issued for; null when it is missing, forged or expired. */
export async function readGoogleReauth(token: string | undefined): Promise<string | null> {
  const claims = await readStepToken(token, REAUTH_AUDIENCE, z.object({ customerId: z.string() }));
  return claims?.customerId ?? null;
}
