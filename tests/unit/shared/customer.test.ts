import { describe, expect, it } from "vitest";

import {
  loginSchema,
  MOBILE_MESSAGE,
  NAME_MESSAGE,
  PASSWORD_MESSAGE,
  signUpSchema,
} from "@/shared/schemas/customer";
import { signInHref } from "@/ui/shop/shop-nav";

const valid = {
  name: "Lakshmi",
  mobile: "9876543210",
  password: "murungakkai",
  confirmPassword: "murungakkai",
  acceptTerms: true,
};

/** Field → message, as the form shows them. */
function problemsOf(change: object): Record<string, string> {
  const result = signUpSchema.safeParse({ ...valid, ...change });
  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [path.join("."), message]),
  );
}

describe("sign-up form (FR-046)", () => {
  it.each(["9876543210", "98765 43210", "+91 98765-43210", "919876543210", "09876543210"])(
    "accepts the mobile %s",
    (mobile) => {
      expect(signUpSchema.parse({ ...valid, mobile }).mobile).toBe("9876543210");
    },
  );

  it.each(["51234 56789", "98765", "98765432101", "98765abcde", ""])(
    "refuses the mobile %s (AC-4)",
    (mobile) => {
      expect(problemsOf({ mobile })).toEqual({ mobile: MOBILE_MESSAGE });
    },
  );

  it.each(["Lakshmi", "S. Priya", "O'Neil", "லட்சுமி பிரியா", "Ré"])("accepts the name %s", (name) => {
    expect(problemsOf({ name })).toEqual({});
  });

  it.each(["A", " A ", "..", "Priya2", "<b>Priya</b>", "x".repeat(51)])("refuses the name %s", (name) => {
    expect(problemsOf({ name })).toEqual({ name: NAME_MESSAGE });
  });

  it.each(["9876543210", "+919876543210", "98765 43210", "short"])(
    "refuses the password %s (AC-3)",
    (password) => {
      expect(problemsOf({ password, confirmPassword: password })).toEqual({ password: PASSWORD_MESSAGE });
    },
  );

  it("shows all problems at once", () => {
    expect(problemsOf({ name: "", mobile: "1", confirmPassword: "other", acceptTerms: false })).toEqual({
      name: NAME_MESSAGE,
      mobile: MOBILE_MESSAGE,
      confirmPassword: "Passwords don't match",
      acceptTerms: "Please accept to continue",
    });
  });
});

describe("log-in form", () => {
  it("needs a number and a password", () => {
    expect(loginSchema.safeParse({ mobile: "98765 43210", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ mobile: "98765 43210", password: "" }).success).toBe(false);
  });
});

describe("signInHref", () => {
  it("remembers the page to come back to", () => {
    expect(signInHref("/login", "/checkout")).toBe("/login?returnTo=%2Fcheckout");
    expect(signInHref("/login", "/")).toBe("/login");
    expect(signInHref("/login", "/search?q=rice")).toBe("/login?returnTo=%2Fsearch%3Fq%3Drice");
    expect(signInHref("/signup", "/login")).toBe("/signup");
    expect(signInHref("/login", "/signup?returnTo=%2Fcheckout")).toBe("/login");
  });
});
