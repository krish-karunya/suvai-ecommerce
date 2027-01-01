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
