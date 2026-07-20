import type { RecurringFrequency } from "../models/RecurringConfig";

/**
 * Compute the next run date for a recurring config given a "from" anchor.
 *
 * Monthly: advance one month and snap to dayOfMonth (if provided).
 * Weekly:  advance 7 days.
 * Biweekly: advance 14 days.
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
  const next = new Date(from);
  if (frequency === "monthly") {
    next.setMonth(next.getMonth() + 1);
    if (dayOfMonth) next.setDate(dayOfMonth);
  } else if (frequency === "weekly") {
    next.setDate(next.getDate() + 7);
  } else if (frequency === "biweekly") {
    next.setDate(next.getDate() + 14);
  }
  return next;
}

/** Extracts YYYY-MM from a Date in local time. */
export function monthFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
