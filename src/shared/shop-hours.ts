import type { DayHours } from "./shop";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const DAYS_IN_WEEK = 7;
const NOON = 12;

/** "08:00" → "8 AM", "18:30" → "6:30 PM". */
export function formatTime(time: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) {
    throw new RangeError(`Expected a time like "08:00", received "${time}"`);
  }
  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours < NOON ? "AM" : "PM";
  const hour12 = hours % NOON === 0 ? NOON : hours % NOON;
  return minutes === "00" ? `${hour12} ${suffix}` : `${hour12}:${String(minutes)} ${suffix}`;
}

/** Monday first, the way a shop sign is read. */
function weekPosition(day: number): number {
  return (day + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
}

function hoursText(entry: DayHours): string {
  return "closed" in entry ? "closed" : `${formatTime(entry.open)} – ${formatTime(entry.close)}`;
}

/**
 * Weekly hours in one line, with equal neighbouring days joined:
 * "Mon–Sat 8 AM – 9 PM · Sunday closed".
 */
export function formatWeeklyHours(hours: readonly DayHours[]): string {
  const week = [...hours].sort((a, b) => weekPosition(a.day) - weekPosition(b.day));

  const groups: { first: number; last: number; text: string }[] = [];
  for (const entry of week) {
    const text = hoursText(entry);
    const current = groups.at(-1);
    if (current?.text === text && weekPosition(entry.day) === weekPosition(current.last) + 1) {
      current.last = entry.day;
    } else {
      groups.push({ first: entry.day, last: entry.day, text });
    }
  }

  return groups
    .map(({ first, last, text }) => {
      const days =
        first === last ? (FULL_DAYS[first] ?? "") : `${SHORT_DAYS[first] ?? ""}–${SHORT_DAYS[last] ?? ""}`;
      return `${days} ${text}`;
    })
    .join(" · ");
}
