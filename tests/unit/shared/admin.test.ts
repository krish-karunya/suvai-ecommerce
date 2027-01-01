import { describe, expect, it } from "vitest";

import { formatRecent } from "@/shared/dates";
import { safeReturnTo } from "@/shared/return-to";
import { createAdminSchema } from "@/shared/schemas/admin";
import { createTemporaryPassword } from "@/shared/temporary-password";

import { parseAdminArguments } from "../../../scripts/lib/admin-arguments";

describe("temporary passwords (architecture §6.2)", () => {
  it("have ten random characters that are easy to read out", () => {
    const passwords = Array.from({ length: 200 }, createTemporaryPassword);
    expect(new Set(passwords).size).toBe(200);
    for (const password of passwords) {
      expect(password).toMatch(/^[A-Za-z2-9]{3}-[A-Za-z2-9]{3}-[A-Za-z2-9]{4}$/);
      expect(password).not.toMatch(/[01OIlio]/);
    }
  });
});

describe("safeReturnTo", () => {
  it.each([
    ["/admin", "/admin"],
    ["/admin/orders?status=PLACED", "/admin/orders?status=PLACED"],
    ["/admin/../checkout", "/admin"],
    ["/administrator", "/admin"],
    ["/checkout", "/admin"],
    ["//evil.example/admin", "/admin"],
    ["/\\evil.example/admin", "/admin"],
    ["https://evil.example/admin", "/admin"],
    ["javascript:alert(1)", "/admin"],
    ["", "/admin"],
    [null, "/admin"],
  ])("%s opens %s", (value, expected) => {
    expect(safeReturnTo(value, "/admin")).toBe(expected);
  });

  it("accepts every page of the shop when the area is the whole site", () => {
    expect(safeReturnTo("/checkout", "/")).toBe("/checkout");
    expect(safeReturnTo("/search?q=tom//dal", "/")).toBe("/search?q=tom//dal");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/./\\evil.example",
    "/%2e//evil.example",
    "/shop/..//evil.example/login",
    "/\t/evil.example",
    "https://evil.example",
  ])("never leaves the shop for %j", (value) => {
    expect(safeReturnTo(value, "/")).toBe("/");
  });
});

describe("formatRecent", () => {
  const now = new Date("2027-01-02T04:30:00Z");
  it.each([
    ["2027-01-02T02:32:00Z", "today, 8:02 AM"],
    ["2027-01-01T18:45:00Z", "today, 12:15 AM"],
    ["2027-01-01T14:15:00Z", "yesterday, 7:45 PM"],
    ["2026-12-30T14:15:00Z", "30 Dec 2026, 7:45 PM"],
  ])("%s is %s in India", (date, text) => {
    expect(formatRecent(new Date(date), now)).toBe(text);
  });
});

describe("new admin (FR-022)", () => {
  const valid = { name: "Brother", loginId: "brother", temporaryPassword: "Tq8-mW2-4LxR" };
  it.each([
    [{ loginId: "my brother" }, "loginId"],
    [{ loginId: "ab" }, "loginId"],
    [{ name: " B " }, "name"],
    [{ temporaryPassword: "ninechars" }, "temporaryPassword"],
  ])("refuses %o", (change, field) => {
    expect(createAdminSchema.safeParse(valid).success).toBe(true);
    expect(createAdminSchema.safeParse({ ...valid, ...change }).error?.issues[0]?.path).toEqual([field]);
  });
});

describe("admin commands", () => {
  it("need a login ID", () => {
    expect(parseAdminArguments(["--login", "owner", "--name", "Owner"])).toEqual({
      login: "owner",
      name: "Owner",
    });
    expect(() => parseAdminArguments([])).toThrow("--login owner");
    expect(() => parseAdminArguments(["--password", "x"])).toThrow();
  });
});
