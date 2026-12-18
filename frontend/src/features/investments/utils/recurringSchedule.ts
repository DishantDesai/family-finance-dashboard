import type { RecurringFrequency } from "../types/investment.types";

/**
 * Recurring-contribution dates, done on plain "YYYY-MM-DD" days in UTC so the browser's time zone
 * can't shift them (a local-time Date for "2027-01-15" in Toronto is the evening of Jan 14).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function toTime(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function toDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** The given day of a month, or its last day when the month is shorter (31 → Feb 28, Apr 30). */
function dayOfMonthIn(year: number, month0: number, dayOfMonth: number): number {
  return Date.UTC(year, month0, Math.min(dayOfMonth, daysInMonth(year, month0)));
}

/** Today in the user's time zone, as "YYYY-MM-DD". */
export function localToday(): string {
  const now = new Date();
  return toDay(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(date: string, days: number): string {
  return toDay(toTime(date) + days * DAY_MS);
}

/**
 * The first auto-post: the first matching day on or after `from`.
 * Monthly: the chosen day of the month (clamped to the month's length).
 * Weekly / biweekly: the chosen weekday (0 = Sunday).
 */
export function firstRunDate(
  frequency: RecurringFrequency,
  from: string,
  dayOfMonth: number,
  dayOfWeek: number
): string {
  const start = toTime(from);
  if (frequency === "monthly") {
    const d = new Date(start);
    const year = d.getUTCFullYear();
    const month0 = d.getUTCMonth();
    const thisMonth = dayOfMonthIn(year, month0, dayOfMonth);
    if (thisMonth >= start) return toDay(thisMonth);
    return toDay(month0 === 11 ? dayOfMonthIn(year + 1, 0, dayOfMonth) : dayOfMonthIn(year, month0 + 1, dayOfMonth));
  }
  const weekday = new Date(start).getUTCDay();
  return toDay(start + ((dayOfWeek - weekday + 7) % 7) * DAY_MS);
}

/** "2027-01-15" (or an ISO timestamp from the API) → "Jan 15, 2027". */
export function formatScheduleDate(date: string): string {
  return new Date(toTime(date.slice(0, 10))).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** 1 → "1st", 22 → "22nd", 31 → "31st". */
export function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${suffix}`;
}
