import { formatTime } from "./shop-hours";

/** All business dates are shown in India time (NFR-011). */
const longDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "Friday, 1 January 2027" */
export function formatLongDate(date: Date): string {
  return longDate.format(date);
}

const clock = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Kolkata",
});

/** The time of day in India: "6:30 PM", "9 AM". */
export function formatClock(date: Date): string {
  return formatTime(clock.format(date));
}
