import { describe, expect, it } from "vitest";

import {
  expectedDelivery,
  missingIngredients,
  shopStatus,
  unmappedIngredients,
  type OpeningSettings,
} from "@/domain/availability";

describe("dish availability (BR-026)", () => {
  const ingredient = (
    ingredientId: string,
    primary: string | null,
    alternatives: string[] = [],
    active = true,
  ) => ({
    ingredientId,
    mapping: { active, primaryProductId: primary, alternativeProductIds: alternatives },
  });
  const inStock =
    (...ids: string[]) =>
    (id: string) =>
      ids.includes(id);

  it("is available while the primary or an alternative can be bought", () => {
    const tomato = ingredient("tomato", "loose", ["country"]);
    expect(missingIngredients([tomato], inStock("loose"))).toEqual([]);
    expect(missingIngredients([tomato], inStock("country"))).toEqual([]);
  });

  it("FR-001 AC-2: names the essential ingredient that is out of stock", () => {
    expect(
      missingIngredients(
        [ingredient("tomato", "loose", ["country"]), ingredient("rice", "rice")],
        inStock("rice"),
      ),
    ).toEqual(["tomato"]);
  });

  it("FR-032 AC-2: a mapping that is switched off makes the dish unavailable", () => {
    expect(missingIngredients([ingredient("rice", "rice", [], false)], inStock("rice"))).toEqual(["rice"]);
  });

  it("FR-036 AC-3: publishing needs an active primary product, in stock or not", () => {
    const active = inStock("rice", "mint-b");
    const needs = [
      ingredient("rice", "rice"),
      ingredient("mint", null, ["mint-b"]),
      ingredient("dal", "old-dal"),
    ];
    expect(unmappedIngredients(needs, active)).toEqual(["mint", "dal"]);
  });
});

describe("opening hours and delivery (BR-027)", () => {
  /** Monday to Saturday 8 AM to 9 PM, closed on Sunday, cut-off 6 PM. */
  const settings = (changes: Partial<OpeningSettings> = {}): OpeningSettings => ({
    weeklyHours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      closed: day === 0,
      open: day === 0 ? null : "08:00",
      close: day === 0 ? null : "21:00",
    })),
    holidays: [],
    sameDayCutoff: "18:00",
    paused: false,
    ...changes,
  });
  const india = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
  const FRIDAY = "2027-01-01";
  const SATURDAY = "2027-01-02";
  const SUNDAY = "2027-01-03";

  const delivery = (date: string, time: string, changes?: Partial<OpeningSettings>) =>
    expectedDelivery(india(date, time), settings(changes));

  it("is today while open and before the cut-off", () => {
    expect(delivery(FRIDAY, "08:00")).toEqual({ text: "Today", from: india(FRIDAY, "08:00") });
    expect(delivery(FRIDAY, "17:59")?.text).toBe("Today");
  });

  it("is the next opening day from the cut-off on", () => {
    expect(delivery(FRIDAY, "18:00")).toEqual({
      text: "Saturday, 2 Jan from 8 AM",
      from: india(SATURDAY, "08:00"),
    });
  });

  it("FR-024 AC-1: an order on a closed Sunday is delivered from Monday's opening", () => {
    expect(delivery(SUNDAY, "10:00")).toEqual({
      text: "Monday, 4 Jan from 8 AM",
      from: india("2027-01-04", "08:00"),
    });
  });

  it("is later the same day when ordered before opening, and the next day after closing", () => {
    expect(delivery(FRIDAY, "06:30")).toEqual({ text: "Today from 8 AM", from: india(FRIDAY, "08:00") });
    expect(delivery(FRIDAY, "21:00")?.from).toEqual(india(SATURDAY, "08:00"));
  });

  it("skips holidays and closed days", () => {
    expect(delivery(FRIDAY, "19:00", { holidays: [SATURDAY] })?.text).toBe("Monday, 4 Jan from 8 AM");
    expect(delivery(FRIDAY, "10:00", { holidays: [FRIDAY] })?.from).toEqual(india(SATURDAY, "08:00"));
  });

  it("uses India's date just after midnight there", () => {
    // 00:30 on Saturday in India is still Friday in UTC.
    expect(expectedDelivery(new Date("2027-01-01T19:00:00Z"), settings())).toMatchObject({
      text: "Today from 8 AM",
    });
  });

  it("has no date while paused, or when the shop never opens", () => {
    expect(delivery(FRIDAY, "10:00", { paused: true })).toBeNull();
    const closed = settings().weeklyHours.map((day) => ({ ...day, closed: true }));
    expect(delivery(FRIDAY, "10:00", { weeklyHours: closed })).toBeNull();
  });

  describe("banner (FR-001)", () => {
    const banner = (date: string, time: string, changes?: Partial<OpeningSettings>) =>
      shopStatus(india(date, time), settings(changes));

    it("shows that the shop is open and delivers today", () => {
      expect(banner(FRIDAY, "10:00")).toMatchObject({
        state: "OPEN",
        message: "Open now · Delivering today till 9 PM",
      });
    });

    it("says tomorrow after the cut-off, while still open", () => {
      expect(banner(FRIDAY, "19:00")).toMatchObject({
        state: "OPEN",
        message: "Open now · Orders placed now will be delivered from tomorrow, 8 AM",
      });
    });

    it("AC-3: closed now, next opening tomorrow at 8", () => {
      expect(banner(FRIDAY, "22:00")).toEqual({
        state: "CLOSED",
        message: "Closed now · Orders placed now will be delivered from tomorrow, 8 AM",
        nextOpenAt: india(SATURDAY, "08:00"),
      });
    });

    it("names a day further away", () => {
      expect(banner(SATURDAY, "22:00").message).toContain("from Monday, 4 Jan, 8 AM");
      expect(banner(FRIDAY, "06:00").message).toContain("from today, 8 AM");
    });

    it("FR-024 AC-2: shows the pause message", () => {
      expect(
        banner(FRIDAY, "10:00", { paused: true, pauseMessage: "Closed for Pongal till 16 Jan" }),
      ).toEqual({
        state: "PAUSED",
        message: "Not taking orders · Closed for Pongal till 16 Jan",
        nextOpenAt: null,
      });
    });

    it("still makes sense when no opening day is known", () => {
      const closed = settings().weeklyHours.map((day) => ({ ...day, closed: true }));
      expect(banner(FRIDAY, "10:00", { weeklyHours: closed }).message).toBe("Closed now");
    });
  });
});
