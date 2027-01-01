import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as callback } from "@/../app/api/auth/google/callback/route";
import * as google from "@/server/auth/google";
import * as customers from "@/server/services/customer-google";

vi.mock("@/server/auth/google", { spy: true });
vi.mock("@/server/services/customer-google", { spy: true });

const answer = (query: string) =>
  callback(new Request(`http://localhost:3000/api/auth/google/callback?${query}`), {
    params: Promise.resolve({}),
  });

/** The visitor sees a page, never the JSON of an API error (API-018). */
async function expectLoginPage(query: string) {
  const response = await answer(query);
  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe("/login?error=google");
  expect(response.headers.getSetCookie()).toEqual([
    expect.stringMatching(/^__Secure-suvai_google_flow=; .*Max-Age=0/),
  ]);
}

describe("API-018: faults on the way back from Google", () => {
  beforeEach(() => {
    vi.mocked(google.finishGoogleCallback).mockResolvedValue({
      ok: true,
      profile: { googleId: "google-1234", email: "lakshmi@example.com", name: "Lakshmi" },
      returnTo: "/checkout",
      reauth: false,
    });
  });

  it("goes back to log in when Google's keys can't be fetched", async () => {
    vi.mocked(google.finishGoogleCallback).mockRejectedValue(new TypeError("fetch failed"));
    await expectLoginPage("code=abc&state=xyz");
  });

  it("goes back to log in when the database can't be reached", async () => {
    vi.mocked(customers.signInWithGoogle).mockRejectedValue(new Error("connect ECONNREFUSED"));
    await expectLoginPage("code=abc&state=xyz");
  });

  it.each([
    ["repeated", "code=a&code=b&state=xyz"],
    ["overlong", `code=${"a".repeat(2001)}&state=xyz`],
    ["missing", "state=xyz"],
  ])("goes back to log in with a %s code", async (_case, query) => {
    await expectLoginPage(query);
    expect(google.finishGoogleCallback).not.toHaveBeenCalled();
  });
});
