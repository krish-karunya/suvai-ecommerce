"use client";

import { useEffect, useState } from "react";

import { shopStatus } from "@/domain/availability";
import type { OpeningRules, ShopStatus } from "@/shared/shop";

const MINUTE_MS = 60_000;

/**
 * The shop's state, kept up to date in the browser from the saved hours (DEC-74): a page
 * opened at 8:55 PM says "Closed now" at 9 PM without a reload. It starts from the state
 * the server worked out, so the first paint matches.
 */
export function useLiveStatus(opening: OpeningRules, initial: ShopStatus): ShopStatus {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    const settings = {
      weeklyHours: opening.hours.map((entry) =>
        "closed" in entry ? { day: entry.day, closed: true } : { ...entry, closed: false },
      ),
      holidays: opening.holidays,
      sameDayCutoff: opening.sameDayCutoff,
      paused: opening.paused,
      pauseMessage: opening.pauseMessage,
    };
    const update = () => {
      const { state, message } = shopStatus(new Date(), settings);
      setStatus((current) =>
        current.state === state && current.message === message ? current : { state, message },
      );
    };
    const timer = window.setInterval(update, MINUTE_MS);
    queueMicrotask(update);
    return () => {
      window.clearInterval(timer);
    };
  }, [opening]);
  return status;
}
