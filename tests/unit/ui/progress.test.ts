import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  finishProgress,
  isInProgress,
  onProgressChange,
  opensAnotherPage,
  startProgress,
} from "@/ui/lib/progress";

describe("the bar between pages", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    finishProgress();
    vi.useRealTimers();
  });

  it("runs from the start until the next page shows, and tells the bar once each time", () => {
    const listener = vi.fn();
    const stop = onProgressChange(listener);
    startProgress();
    startProgress();
    expect(isInProgress()).toBe(true);
    finishProgress();
    finishProgress();
    expect(isInProgress()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    startProgress();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("never stays for ever", () => {
    startProgress();
    vi.advanceTimersByTime(20_000);
    expect(isInProgress()).toBe(false);
  });

  it.each([
    ["/dishes", true],
    ["/info/terms?from=footer", true],
    ["?tab=security", true],
    ["/info/terms", false],
    ["/info/terms#returns", false],
    ["#returns", false],
    ["https://wa.me/919876543210", false],
    ["tel:+919876543210", false],
  ])("a link to %s opens another page here: %s", (target, expected) => {
    expect(opensAnotherPage(target, "http://localhost:3000/info/terms")).toBe(expected);
  });
});
