import { describe, expect, it } from "vitest";

import type { DayHours } from "@/shared/shop";
import { formatTime, formatWeeklyHours } from "@/shared/shop-hours";

const open = (day: number, from = "08:00", to = "21:00"): DayHours => ({ day, open: from, close: to });
const closed = (day: number): DayHours => ({ day, closed: true });

describe("formatTime", () => {
  it.each([
    ["00:00", "12 AM"],
    ["08:00", "8 AM"],
    ["12:00", "12 PM"],
    ["18:30", "6:30 PM"],
    ["21:00", "9 PM"],
  ])("shows %s as %s", (time, expected) => {
    expect(formatTime(time)).toBe(expected);
  });

  it.each(["8:00", "24:00", "08:60", ""])("refuses %j", (time) => {
    expect(() => formatTime(time)).toThrow(RangeError);
  });
});

describe("formatWeeklyHours (FR-024)", () => {
  it("joins equal days and names the closed day", () => {
    const hours = [closed(0), ...[1, 2, 3, 4, 5, 6].map((day) => open(day))];
    expect(formatWeeklyHours(hours)).toBe("Mon–Sat 8 AM – 9 PM · Sunday closed");
  });

  it("splits days that differ and does not join days that are not neighbours", () => {
    const hours = [open(0, "09:00", "13:00"), open(1), open(2), closed(3), open(4), open(5), open(6)];
    expect(formatWeeklyHours(hours)).toBe(
      "Mon–Tue 8 AM – 9 PM · Wednesday closed · Thu–Sat 8 AM – 9 PM · Sunday 9 AM – 1 PM",
    );
  });

  it("shows one range when every day is the same", () => {
    expect(formatWeeklyHours([0, 1, 2, 3, 4, 5, 6].map((day) => open(day)))).toBe("Mon–Sun 8 AM – 9 PM");
  });
});
