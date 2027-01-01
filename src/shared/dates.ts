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

const calendarDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Kolkata" });
const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
const DAY_MS = 24 * 60 * 60 * 1000;

/** "today, 8:02 AM", "yesterday, 7:45 PM" or "3 Jan 2027, 7:45 PM". */
export function formatRecent(date: Date, now: Date): string {
  const day = calendarDay.format(date);
  let name = shortDate.format(date);
  if (day === calendarDay.format(now)) {
    name = "today";
  } else if (day === calendarDay.format(new Date(now.getTime() - DAY_MS))) {
    name = "yesterday";
  }
  return `${name}, ${formatClock(date)}`;
}

/** Today's calendar date in India, "2027-01-15": holidays are kept in this form. */
export function indiaDate(date: Date): string {
  return calendarDay.format(date);
}

/** "31 Oct 2026" */
export function formatShortDate(date: Date): string {
  return shortDate.format(date);
}

/** The time of day in India: "6:30 PM", "9 AM". */
export function formatClock(date: Date): string {
  return formatTime(clock.format(date));
}
