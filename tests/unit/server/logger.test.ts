import { describe, expect, it } from "vitest";

import { createLogger } from "@/server/logger";

function logged(fields: Record<string, unknown>): string {
  let output = "";
  const log = createLogger("info", {
    write: (line: string) => {
      output += line;
    },
  });
  log.info(fields, "event");
  return output;
}

describe("logger (NFR-008)", () => {
  it("writes IDs and codes as JSON", () => {
    expect(JSON.parse(logged({ orderNumber: "261031-0007", ms: 12 }))).toMatchObject({
      level: 30,
      orderNumber: "261031-0007",
      ms: 12,
      msg: "event",
    });
  });

  it("hides personal and secret fields, also one level down", () => {
    const output = logged({
      mobile: "+919000000000",
      customer: { name: "Test Customer", email: "a@b.in", id: "42" },
      headers: { cookie: "session", authorization: "Bearer key" },
    });
    expect(output).toContain('"id":"42"');
    expect(output).not.toMatch(/9000000000|Test Customer|a@b\.in|session|Bearer/);
  });

  it("describes errors without the values they quote", () => {
    const output = logged({ err: new Error("No account for 9000000000") });
    expect(output).toContain("[number]");
    expect(output).not.toContain("9000000000");
  });
});
