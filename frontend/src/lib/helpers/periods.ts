import { currentMonthKey, getLastNMonths } from "./dates";

export type PeriodType = "3m" | "6m" | "ytd" | "1y" | "all" | "year" | "month";

export interface Period {
  type: PeriodType;
  year?: number;
  month?: string; // YYYY-MM
}

export const DEFAULT_PERIOD: Period = { type: "all" };

export const PERIOD_CHIPS: { type: PeriodType; label: string }[] = [
  { type: "3m", label: "3M" },
  { type: "6m", label: "6M" },
  { type: "ytd", label: "YTD" },
  { type: "1y", label: "1Y" },
  { type: "all", label: "All" },
];

export function getPeriodRange(period: Period): { from: string; to: string } | null {
  const now = new Date();
  const cur = currentMonthKey();

  switch (period.type) {
    case "all":
      return null;
    case "3m":
      return { from: getLastNMonths(3)[0], to: cur };
    case "6m":
      return { from: getLastNMonths(6)[0], to: cur };
    case "ytd":
      return { from: `${now.getFullYear()}-01`, to: cur };
    case "1y":
      return { from: getLastNMonths(12)[0], to: cur };
    case "year": {
      const y = period.year ?? now.getFullYear();
      return { from: `${y}-01`, to: `${y}-12` };
    }
    case "month": {
      const m = period.month ?? cur;
      return { from: m, to: m };
    }
  }
}

export function filterByPeriod<T>(
  items: T[],
  getMonth: (item: T) => string,
  period: Period
): T[] {
  const range = getPeriodRange(period);
  if (!range) return items;
  return items.filter((item) => {
    const m = getMonth(item);
    return m >= range.from && m <= range.to;
  });
}

export function getAvailableYears(months: string[]): number[] {
  const years = new Set(months.map((m) => parseInt(m.slice(0, 4))));
  return Array.from(years).sort((a, b) => b - a);
}

export function periodLabel(period: Period): string {
  switch (period.type) {
    case "3m": return "Last 3 Months";
    case "6m": return "Last 6 Months";
    case "ytd": return "Year to Date";
    case "1y": return "Last 12 Months";
    case "all": return "All Time";
    case "year": return `Year ${period.year}`;
    case "month": {
      if (!period.month) return "This Month";
      const [y, m] = period.month.split("-");
      return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-CA", {
        month: "long", year: "numeric",
      });
    }
  }
}
