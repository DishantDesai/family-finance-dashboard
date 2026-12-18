import type { RecurringFrequency } from "../models/RecurringConfig";

/**
 * Compute the next run date for a recurring config given a "from" anchor.
 *
 * Monthly: the next month, on dayOfMonth (1–31; the last day in shorter months, so 31 → Feb 28,
 *          Apr 30). Without dayOfMonth, the anchor's own day.
 * Weekly:  advance 7 days.
 * Biweekly: advance 14 days.
 *
 * Run dates are calendar days stored as UTC midnight, so this works in UTC. (Local-time
 * setMonth/setDate also overflowed: Jan 31 + 1 month became Mar 3, skipping February.)
 *
 * Note: dayOfWeek is intentionally not used to re-anchor weekly/biweekly cadence
 * — once the first run lands on the desired weekday (via startDate selection
 * by the caller), simple +7/+14 keeps it on the same weekday.
 */
export function computeNextRunDate(
  from: Date,
  frequency: RecurringFrequency,
  dayOfMonth?: number,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _dayOfWeek?: number
): Date {
  const dayMs = 24 * 60 * 60 * 1000;
  if (frequency === "weekly") return new Date(from.getTime() + 7 * dayMs);
  if (frequency === "biweekly") return new Date(from.getTime() + 14 * dayMs);

  const year = from.getUTCFullYear();
  const month0 = from.getUTCMonth() + 1; // Date.UTC rolls month 12 into January of next year
  const lastDay = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const day = Math.min(dayOfMonth ?? from.getUTCDate(), lastDay);
  return new Date(Date.UTC(year, month0, day));
}

/** Extracts YYYY-MM from a Date in local time. */
export function monthFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
