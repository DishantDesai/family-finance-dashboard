/**
 * Projection math helpers for investment goal tracking.
 *
 * All month strings are expected in the canonical `YYYY-MM` format. Date math
 * is done on plain integers (year * 12 + month) so we never hit DST/timezone
 * issues when comparing months.
 */

interface GoalProjectionParams {
  currentBalance: number;
  avgMonthlyContribution: number;
  targetAmount: number;
  targetDate: string; // YYYY-MM
  currentMonth: string; // YYYY-MM
}

interface GoalProjectionResult {
  projectedDate: string | null;
  monthlyNeeded: number;
  isOnTrack: boolean;
  monthsBehind: number;
}

/**
 * Convert a `YYYY-MM` string into a single integer (year * 12 + (month - 1)).
 * Returns NaN if the string is malformed — callers should guard.
 */
function monthToInt(month: string): number {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return Number.NaN;
  return y * 12 + (m - 1);
}

/**
 * Inverse of {@link monthToInt} — turn an integer back into a `YYYY-MM` string.
 */
function intToMonth(value: number): string {
  const year = Math.floor(value / 12);
  const month = (value % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

/**
 * Given current balance, avg monthly contribution, target amount, and target
 * date, project whether the goal will be hit on time and by how much we are
 * ahead/behind schedule.
 */
export function computeGoalProjection(
  params: GoalProjectionParams
): GoalProjectionResult {
  const { currentBalance, avgMonthlyContribution, targetAmount, targetDate, currentMonth } = params;

  const currentInt = monthToInt(currentMonth);
  const targetInt = monthToInt(targetDate);
  const monthsRemaining = Math.max(targetInt - currentInt, 0);
  const shortfall = Math.max(targetAmount - currentBalance, 0);

  // Monthly contribution needed to hit target by targetDate.
  const monthlyNeeded =
    monthsRemaining > 0 ? shortfall / monthsRemaining : shortfall;

  // Months until target hit at current pace.
  let projectedDate: string | null;
  if (currentBalance >= targetAmount) {
    projectedDate = currentMonth;
  } else if (avgMonthlyContribution <= 0) {
    projectedDate = null;
  } else {
    const monthsNeeded = Math.ceil(shortfall / avgMonthlyContribution);
    projectedDate = intToMonth(currentInt + monthsNeeded);
  }

  const projectedInt = projectedDate ? monthToInt(projectedDate) : Number.POSITIVE_INFINITY;
  const isOnTrack = projectedInt <= targetInt;
  const monthsBehind = Number.isFinite(projectedInt)
    ? projectedInt - targetInt
    : Number.POSITIVE_INFINITY;

  return { projectedDate, monthlyNeeded, isOnTrack, monthsBehind };
}

/**
 * Returns the average monthly contribution across all snapshots provided.
 * Returns 0 if the array is empty so callers can divide safely.
 */
export function avgMonthlyContribution(
  snapshots: Array<{ contribution: number }>
): number {
  if (snapshots.length === 0) return 0;
  const total = snapshots.reduce((sum, snap) => sum + (snap.contribution ?? 0), 0);
  return total / snapshots.length;
}

/**
 * Remaining contribution room = cumulative room - YTD contributions, floored
 * at zero (over-contributions show as zero rather than negative room).
 */
export function remainingRoom(
  cumulativeRoom: number,
  ytdContributions: number
): number {
  return Math.max(cumulativeRoom - ytdContributions, 0);
}

/**
 * Accrued value of a GIC at a given point in time, using annual compounding
 * pro-rated by elapsed months: `principal * (1 + rate/100) ^ (months / 12)`.
 *
 * - `interestRate` is the annual rate as a percentage (e.g. 5 means 5%).
 * - `startDate` and `asOfDate` accept either `YYYY-MM-DD` or any value parseable
 *   by `new Date()`. Defaults `asOfDate` to "now" when omitted.
 */
export function gicAccruedValue(
  principal: number,
  interestRate: number,
  startDate: string,
  asOfDate?: string
): number {
  const start = new Date(startDate);
  const asOf = asOfDate ? new Date(asOfDate) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(asOf.getTime())) {
    return principal;
  }

  const msPerMonth = 1000 * 60 * 60 * 24 * (365.25 / 12);
  const elapsedMonths = Math.max((asOf.getTime() - start.getTime()) / msPerMonth, 0);

  return principal * Math.pow(1 + interestRate / 100, elapsedMonths / 12);
}
