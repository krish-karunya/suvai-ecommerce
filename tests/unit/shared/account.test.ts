import { describe, expect, it } from "vitest";

import { maskEmail } from "@/shared/contact";
import {
  addressInputSchema,
  deleteAccountSchema,
  passwordChangeSchema,
  profileUpdateSchema,
} from "@/shared/schemas/account";
import { accountTabOf } from "@/ui/shop/account/tabs";

const address = {
  label: "HOME",
  deliveryAreaId: "65a1b2c3d4e5f60718293a4b",
  line: "12, 3rd Street",
  landmark: "Near temple",
  note: "",
  isDefault: true,
};

const fieldsOf = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map(({ path, message }) => [path.join("."), message]));

describe("addressInputSchema (FR-012, FR-049)", () => {
  it("accepts an address and turns an empty note into none", () => {
    expect(addressInputSchema.parse(address)).toEqual({ ...address, note: null });
  });

  it("uses the PRD messages", () => {
    const result = addressInputSchema.safeParse({
      ...address,
      deliveryAreaId: "",
      line: "12",
      landmark: "  ",
    });
    expect(fieldsOf(result)).toEqual({
      deliveryAreaId: "Choose your area",
      line: "Please enter your address (at least 5 characters)",
      landmark: "Please add a landmark",
    });
  });

  it("refuses long notes and unknown labels", () => {
    expect(addressInputSchema.safeParse({ ...address, note: "x".repeat(201) }).success).toBe(false);
    expect(addressInputSchema.safeParse({ ...address, label: "OFFICE" }).success).toBe(false);
  });
});

describe("profileUpdateSchema (P-53)", () => {
  it("takes the name only", () => {
    expect(profileUpdateSchema.parse({ name: "  Lakshmi S " })).toEqual({ name: "Lakshmi S" });
    expect(profileUpdateSchema.safeParse({ name: "Lakshmi", mobile: "9876543210" }).success).toBe(false);
  });
});

describe("passwordChangeSchema (FR-049)", () => {
  const change = {
    currentPassword: "murungakkai",
    newPassword: "vendakkai-27",
    confirmPassword: "vendakkai-27",
  };

  it("accepts a change, and a first password without a current one", () => {
    expect(passwordChangeSchema.safeParse(change).success).toBe(true);
    expect(passwordChangeSchema.safeParse({ ...change, currentPassword: null }).success).toBe(true);
  });

  it("asks for matching, new and long enough passwords", () => {
    expect(fieldsOf(passwordChangeSchema.safeParse({ ...change, confirmPassword: "other" }))).toEqual({
      confirmPassword: "Passwords don't match",
    });
    expect(
      fieldsOf(
        passwordChangeSchema.safeParse({
          ...change,
          newPassword: "murungakkai",
          confirmPassword: "murungakkai",
        }),
      ),
    ).toEqual({
      newPassword: "Choose a password that's different from the current one",
    });
    expect(
      passwordChangeSchema.safeParse({ ...change, newPassword: "short", confirmPassword: "short" }).success,
    ).toBe(false);
  });
});

describe("deleteAccountSchema (FR-051)", () => {
  it("needs DELETE and exactly one proof", () => {
    expect(deleteAccountSchema.safeParse({ confirmText: "DELETE", password: "x" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirmText: "DELETE", reauthToken: "t" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirmText: "delete", password: "x" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmText: "DELETE" }).success).toBe(false);
    expect(
      deleteAccountSchema.safeParse({ confirmText: "DELETE", password: "x", reauthToken: "t" }).success,
    ).toBe(false);
  });
});

describe("maskEmail and accountTabOf", () => {
  it("hides most of the email's name part", () => {
    expect(maskEmail("lakshmi.devi@gmail.com")).toBe("lakshm•••@gmail.com");
    expect(maskEmail("ab@x.in")).toBe("a•••@x.in");
  });

  it("opens the tab in the address, or the addresses", () => {
    expect(accountTabOf("security")).toBe("security");
    expect(accountTabOf(undefined)).toBe("addresses");
    expect(accountTabOf(["profile", "security"])).toBe("addresses");
    expect(accountTabOf("admin")).toBe("addresses");
  });
});
