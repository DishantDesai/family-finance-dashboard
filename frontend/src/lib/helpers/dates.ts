export function toMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function currentMonthKey(): string {
  return toMonthKey(new Date());
}

export function monthLabel(key: string): string {
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("en-CA", { month: "long", year: "numeric" });
}

export function monthShortLabel(key: string): string {
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("en-CA", { month: "short", year: "2-digit" });
}

export function getPrevMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return toMonthKey(d);
}

export function getNextMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m, 1); // m as 0-indexed = m+1 month
  return toMonthKey(d);
}

export function getLastNMonths(n: number, from?: string): string[] {
  const months: string[] = [];
  let cur = from ?? currentMonthKey();
  for (let i = 0; i < n; i++) {
    months.unshift(cur);
    cur = getPrevMonth(cur);
  }
  return months;
}

export function formatDate(dateStr: string | Date): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

export function monthsUntil(targetDate: string | Date): number {
  const target = new Date(targetDate);
  const now = new Date();
  return Math.max(
    1,
    (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth())
  );
}

export function recentMonths(count = 24): string[] {
  return getLastNMonths(count);
}
