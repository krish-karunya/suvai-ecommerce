import { createHash } from "node:crypto";

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK, type JWTVerifyGetKey } from "jose";
import { vi } from "vitest";

/** The client ID that vitest.config.mts gives the tests. */
export const TEST_CLIENT_ID = "suvai-test.apps.googleusercontent.com";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";

type SigningKey = Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];

interface IdTokenOptions {
  audience?: string;
  issuer?: string;
  expiresIn?: string;
  /** A key Google doesn't publish, as in a forged token. */
  key?: SigningKey;
}

/**
 * Stands in for Google in tests: signs ID tokens with a key of its own, publishes that key,
 * and answers the token exchange. Nothing reaches the network.
 */
export class FakeGoogle {
  /** What the next code exchange returns. */
  idToken = "";
  tokenStatus = 200;
  /** The form of the last code exchange, to check PKCE. */
  lastExchange: URLSearchParams | undefined;

  private constructor(
    private readonly privateKey: SigningKey,
    private readonly publicJwk: JWK,
  ) {}

  static async create(): Promise<FakeGoogle> {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "fake-google-1", alg: "RS256", use: "sig" };
    return new FakeGoogle(privateKey, jwk);
  }

  static async otherKey(): Promise<SigningKey> {
    return (await generateKeyPair("RS256")).privateKey;
  }

  keys(): JWTVerifyGetKey {
    return createLocalJWKSet({ keys: [this.publicJwk] });
  }

  async signIdToken(claims: Record<string, unknown>, options: IdTokenOptions = {}): Promise<string> {
    return new SignJWT({ email_verified: true, ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "fake-google-1" })
      .setIssuer(options.issuer ?? "https://accounts.google.com")
      .setAudience(options.audience ?? TEST_CLIENT_ID)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? "1h")
      .sign(options.key ?? this.privateKey);
  }

  /** Answers Google's token and key addresses instead of the network. */
  install(): void {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input, init);
      if (request.url === TOKEN_URL) {
        this.lastExchange = new URLSearchParams(await request.text());
        return this.tokenStatus === 200
          ? Response.json({
              access_token: "fake-access",
              token_type: "Bearer",
              expires_in: 3600,
              id_token: this.idToken,
            })
          : Response.json({ error: "invalid_grant" }, { status: this.tokenStatus });
      }
      if (request.url === KEYS_URL) {
        return Response.json({ keys: [this.publicJwk] });
      }
      throw new Error(`Unexpected request in a test: ${request.url}`);
    });
  }
}

/** PKCE S256: the challenge that belongs to a verifier. */
export function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** "name=value" of a Set-Cookie line. */
export function cookiePair(setCookie: string): [string, string] {
  const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(setCookie) ?? [];
  return [name, value];
}
