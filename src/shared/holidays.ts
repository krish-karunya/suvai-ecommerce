/**
 * Holidays are saved one day each (DEC-74) and shown as ranges: "14 – 16 Jan 2027 · Pongal".
 * Dates are calendar dates in India, "2027-01-14".
 */

export interface Holiday {
  date: string;
  note: string | null;
}

export interface HolidayRange {
  from: string;
  to: string;
  note: string | null;
  dates: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A longer closure is better handled with the pause switch. */
export const MAX_HOLIDAY_RANGE_DAYS = 31;

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function fromTime(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** Every date from `from` to `to`, both included; empty when `to` is before `from`. */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let time = toTime(from); time <= toTime(to); time += DAY_MS) {
    dates.push(fromTime(time));
  }
  return dates;
}

/** Days next to each other with the same note become one range. */
export function groupHolidays(holidays: readonly Holiday[]): HolidayRange[] {
  const ranges: HolidayRange[] = [];
  for (const { date, note } of [...holidays].sort((a, b) => a.date.localeCompare(b.date))) {
    const last = ranges.at(-1);
    if (last?.note === note && toTime(date) - toTime(last.to) === DAY_MS) {
      last.to = date;
      last.dates.push(date);
    } else {
      ranges.push({ from: date, to: date, note, dates: [date] });
    }
  }
  return ranges;
}

const dayMonthYear = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "26 Jan 2027", "14 – 16 Jan 2027", "30 Jan – 2 Feb 2027" or "30 Dec 2026 – 2 Jan 2027". */
export function formatHolidayRange({ from, to }: Pick<HolidayRange, "from" | "to">): string {
  const start = dayMonthYear.formatToParts(toTime(from));
  const end = dayMonthYear.format(toTime(to));
  if (from === to) {
    return end;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) => start.find((entry) => entry.type === type)?.value;
  if (from.slice(0, 4) !== to.slice(0, 4)) {
    return `${dayMonthYear.format(toTime(from))} – ${end}`;
  }
  if (from.slice(0, 7) !== to.slice(0, 7)) {
    return `${part("day")} ${part("month")} – ${end}`;
  }
  return `${part("day")} – ${end}`;
}
