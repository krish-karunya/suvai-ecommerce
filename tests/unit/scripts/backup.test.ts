import { describe, expect, it } from "vitest";

import {
  backupFileName,
  parseRestoreArguments,
  sourceDatabaseOf,
  splitUri,
} from "../../../scripts/lib/backup";

describe("backup files (database §9.4)", () => {
  it("names the file by environment and India time, and reads the name back", () => {
    const name = backupFileName("suvai_dev", new Date("2026-12-31T20:05:00Z"));
    expect(name).toBe("suvai-dev-20270101-0135.archive.gz");
    expect(sourceDatabaseOf(`backups/${name}`)).toBe("suvai_dev");
    expect(() => sourceDatabaseOf("photo.jpg")).toThrow(/db:backup/);
  });

  it("splits the address without losing its options", () => {
    expect(splitUri("mongodb+srv://u:p@host.net/suvai_dev?w=majority")).toEqual({
      server: "mongodb+srv://u:p@host.net",
      database: "suvai_dev",
      options: "?w=majority",
    });
  });
});

describe("db:restore arguments", () => {
  it("reads the file and the target in any order", () => {
    const expected = { file: "a.gz", target: "suvai_scratch" };
    expect(parseRestoreArguments(["a.gz", "--target", "suvai_scratch"])).toEqual(expected);
    expect(parseRestoreArguments(["--target", "suvai_scratch", "a.gz"])).toEqual(expected);
  });

  it("refuses the real shop's database without --confirm-prod", () => {
    expect(() => parseRestoreArguments(["a.gz", "--target", "suvai_prod"])).toThrow(/--confirm-prod/);
    expect(parseRestoreArguments(["a.gz", "--target", "suvai_prod", "--confirm-prod"]).target).toBe(
      "suvai_prod",
    );
  });

  it.each([[[]], [["a.gz"]], [["a.gz", "b.gz", "--target", "x"]], [["a.gz", "--target", "a b"]]])(
    "refuses %j",
    (args) => {
      expect(() => parseRestoreArguments(args)).toThrow();
    },
  );
});
