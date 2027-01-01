import { createHash, randomBytes } from "node:crypto";

import { errors, jwtVerify, SignJWT, type JWTHeaderParameters } from "jose";
import { z } from "zod";

import { getEnv } from "@/server/env";

import { ACCESS_TOKEN_SECONDS, type AccountType } from "./accounts";

const ALGORITHM = "HS256";
const ISSUER = "suvai";
/** A customer token is useless in the admin panel, and the other way round. */
const AUDIENCE: Record<AccountType, string> = { CUSTOMER: "suvai-shop", ADMIN: "suvai-admin" };

const REFRESH_TOKEN_BYTES = 32;

const objectId = z.string().regex(/^[0-9a-f]{24}$/);
const claimsSchema = z.object({
  sub: objectId,
  sid: objectId,
  role: z.enum(["CUSTOMER", "ADMIN"]),
});

/** Who is signed in. IDs only: a token never holds a name, mobile or email (BR-040). */
export interface Identity {
  accountType: AccountType;
  accountId: string;
  sessionId: string;
}

export type AccessTokenCheck =
  | { status: "VALID"; identity: Identity }
  /** Genuine but too old: the browser should refresh it. */
  | { status: "EXPIRED" }
  | { status: "INVALID" };

const encoder = new TextEncoder();

export async function signAccessToken({ accountType, accountId, sessionId }: Identity): Promise<string> {
  const [{ kid, secret }] = getEnv().JWT_SIGNING_KEYS;
  return new SignJWT({ sid: sessionId, role: accountType })
    .setProtectedHeader({ alg: ALGORITHM, kid })
    .setSubject(accountId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE[accountType])
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_SECONDS}s`)
    .sign(encoder.encode(secret));
}

/** The key named in the token's header. Older keys keep working until they are taken out. */
function keyFor({ kid }: JWTHeaderParameters): Uint8Array {
  const key = getEnv().JWT_SIGNING_KEYS.find((candidate) => candidate.kid === kid);
  if (!key) {
    throw new errors.JWKSNoMatchingKey();
  }
  return encoder.encode(key.secret);
}

/** Checks signature, age, issuer, audience and role (architecture §6.1). No database needed. */
export async function checkAccessToken(token: string, accountType: AccountType): Promise<AccessTokenCheck> {
  try {
    const { payload } = await jwtVerify(token, keyFor, {
      algorithms: [ALGORITHM],
      issuer: ISSUER,
      audience: AUDIENCE[accountType],
      requiredClaims: ["exp"],
    });
    const claims = claimsSchema.safeParse(payload);
    if (claims.data?.role !== accountType) {
      return { status: "INVALID" };
    }
    return {
      status: "VALID",
      identity: { accountType, accountId: claims.data.sub, sessionId: claims.data.sid },
    };
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      return { status: "EXPIRED" };
    }
    if (error instanceof errors.JOSEError) {
      return { status: "INVALID" };
    }
    throw error;
  }
}

/**
 * Short-lived signed notes kept in a cookie between two steps of a sign-in, such as the
 * Google round trip (ADR-018). Signed with the same keys as the access tokens, with an
 * audience of their own, so no note can pass for a session or for another kind of note.
 */
export async function signStepToken(
  claims: Record<string, string>,
  audience: `suvai-${string}`,
  seconds: number,
): Promise<string> {
  const [{ kid, secret }] = getEnv().JWT_SIGNING_KEYS;
  return new SignJWT(claims)
    .setProtectedHeader({ alg: ALGORITHM, kid })
    .setIssuer(ISSUER)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(encoder.encode(secret));
}

/** The note's claims, checked with `schema`; null when it is missing, forged, expired or of another kind. */
export async function readStepToken<Claims>(
  token: string | undefined,
  audience: `suvai-${string}`,
  schema: z.ZodType<Claims>,
): Promise<Claims | null> {
  if (!token) {
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, keyFor, {
      algorithms: [ALGORITHM],
      issuer: ISSUER,
      audience,
      requiredClaims: ["exp"],
    });
    return schema.safeParse(payload).data ?? null;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      return null;
    }
    throw error;
  }
}

/** 256 random bits. Only the browser gets the token; the database keeps its hash. */
export function createRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");
  return { token, hash: hashRefreshToken(token) };
}

/** A fast hash is enough here: nobody can guess 256 random bits. */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
