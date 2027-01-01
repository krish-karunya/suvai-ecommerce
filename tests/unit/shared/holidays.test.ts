import { describe, expect, it } from "vitest";

import { indiaDate } from "@/shared/dates";
import { datesBetween, formatHolidayRange, groupHolidays } from "@/shared/holidays";

describe("holiday ranges (DEC-74)", () => {
  it("lists every day of a range, across a month end", () => {
    expect(datesBetween("2027-01-30", "2027-02-02")).toEqual([
      "2027-01-30",
      "2027-01-31",
      "2027-02-01",
      "2027-02-02",
    ]);
    expect(datesBetween("2027-01-14", "2027-01-14")).toEqual(["2027-01-14"]);
    expect(datesBetween("2027-01-15", "2027-01-14")).toEqual([]);
  });

  it("joins days next to each other with the same name", () => {
    const ranges = groupHolidays([
      { date: "2027-01-26", note: "Republic Day" },
      { date: "2027-01-15", note: "Pongal" },
      { date: "2027-01-14", note: "Pongal" },
      { date: "2027-01-16", note: null },
    ]);
    expect(ranges.map(({ from, to, note }) => ({ from, to, note }))).toEqual([
      { from: "2027-01-14", to: "2027-01-15", note: "Pongal" },
      { from: "2027-01-16", to: "2027-01-16", note: null },
      { from: "2027-01-26", to: "2027-01-26", note: "Republic Day" },
    ]);
    expect(ranges[0]?.dates).toEqual(["2027-01-14", "2027-01-15"]);
  });

  it("writes ranges the short way", () => {
    expect(formatHolidayRange({ from: "2027-01-26", to: "2027-01-26" })).toBe("26 Jan 2027");
    expect(formatHolidayRange({ from: "2027-01-14", to: "2027-01-16" })).toBe("14 – 16 Jan 2027");
    expect(formatHolidayRange({ from: "2027-01-30", to: "2027-02-02" })).toBe("30 Jan – 2 Feb 2027");
    expect(formatHolidayRange({ from: "2026-12-31", to: "2027-01-01" })).toBe("31 Dec 2026 – 1 Jan 2027");
  });

  it("takes today's date in India, not in UTC", () => {
    // 11:30 PM on 31 Dec in UTC is already 1 Jan in Arni.
    expect(indiaDate(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});
