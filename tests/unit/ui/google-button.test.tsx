import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GoogleButton, googleProblemOf } from "@/ui/shop/google-button";

describe("GoogleButton (C09, C10, FR-047)", () => {
  it("is a full-page link to the start of Google sign-in", () => {
    const html = renderToStaticMarkup(<GoogleButton returnTo="/" />);
    expect(html).toContain('href="/api/auth/google/start"');
    expect(html).toContain("Continue with Google");
  });

  it("passes on the page to come back to", () => {
    const html = renderToStaticMarkup(<GoogleButton returnTo="/checkout?step=2" />);
    expect(html).toContain('href="/api/auth/google/start?returnTo=%2Fcheckout%3Fstep%3D2"');
  });
});

describe("googleProblemOf", () => {
  it("explains each way Google sign-in can come back", () => {
    expect(googleProblemOf("google")).toMatch(/didn't work/);
    expect(googleProblemOf("google-cancelled")).toBe("Google sign-in was cancelled.");
    expect(googleProblemOf("google-unavailable")).toMatch(/isn't available here yet/);
    expect(googleProblemOf("google-expired")).toMatch(/took too long/);
    expect(googleProblemOf("disabled")).toBe("Please call the shop to use this account.");
  });

  it("says nothing for no reason or an unknown one", () => {
    expect(googleProblemOf(null)).toBeUndefined();
    expect(googleProblemOf("<script>")).toBeUndefined();
    expect(googleProblemOf("constructor")).toBeUndefined();
  });
});
