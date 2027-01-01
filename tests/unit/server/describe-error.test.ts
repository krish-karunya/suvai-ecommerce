import { mongo } from "mongoose";
import { describe, expect, it } from "vitest";

import { CustomerModel } from "@/server/db/models/customer";
import { describeError } from "@/server/describe-error";

const MOBILE = "+919000000000";

describe("describeError (NFR-008: no personal data in logs)", () => {
  it("keeps the field of a duplicate, not the mobile number", () => {
    const error = new mongo.MongoServerError({
      message: `E11000 duplicate key error dup key: { mobile: "${MOBILE}" }`,
      code: 11_000,
      keyPattern: { mobile: 1 },
      keyValue: { mobile: MOBILE },
    });
    const described = describeError(error);
    expect(described).toMatchObject({ code: 11_000, keyPattern: ["mobile"] });
    expect(JSON.stringify(described)).not.toContain("9000000000");
  });

  it("keeps the fields of a failed validation, not their values", async () => {
    const customer = new CustomerModel({ name: "A", mobile: "12345-private" });
    const error: unknown = await customer.validate().catch((reason: unknown) => reason);
    const described = describeError(error);
    expect(described).toMatchObject({ fields: { mobile: "regexp", name: "minlength", consent: "required" } });
    expect(JSON.stringify(described)).not.toContain("12345-private");
  });

  it.each(["9000000000", "+91 90000 00000", "91-9000000000"])(
    "masks the number %s in a message",
    (number) => {
      expect(describeError(new Error(`No account for ${number}, a@b.in`)).message).toBe(
        "No account for [number], [email]",
      );
    },
  );

  it("describes the cause as well, and survives values that are not errors", () => {
    expect(describeError(new Error("outer", { cause: new Error("inner") }))).toMatchObject({
      message: "outer",
      cause: { message: "inner" },
    });
    expect(describeError("text")).toEqual({ type: "string" });
  });
});
