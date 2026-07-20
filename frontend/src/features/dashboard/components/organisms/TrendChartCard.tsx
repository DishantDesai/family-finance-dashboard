import { useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import type { TrendData } from "../../types/dashboard.types";

interface Props {
  trend: TrendData;
}

type TabKey = "flow" | "savings" | "networth";

const TABS: { key: TabKey; label: string }[] = [
  { key: "flow", label: "Income vs Expenses" },
  { key: "savings", label: "Savings Rate" },
  { key: "networth", label: "Net Worth" },
];

// "2026-01" -> "Jan"
const shortMonth = (m: string) =>
  new Date(m + "-01").toLocaleDateString("en-CA", { month: "short" });

// Compact CAD, e.g. "$4.2k" / "-$1.1k" / "$820"
const fmtCompact = (v: number) => {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
};

// Full CAD for tooltips, e.g. "$4,231"
const fmtCAD = (v: number) => {
  const sign = v < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(v)).toLocaleString("en-CA")}`;
};

const fmtPct = (v: number) => `${v.toFixed(1)}%`;

interface ChartRow {
  month: string;
  income: number;
  expenses: number;
  cashFlow: number;
  savingsRate: number;
  netWorth: number;
}

// --- Tooltip prop typing (recharts injects these into cloned content) -------
interface TooltipItem {
  dataKey?: string | number;
  value?: number;
  payload?: ChartRow;
}
interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
}

function FlowTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const positive = row.cashFlow >= 0;
  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white/95 p-3 text-sm shadow-lg backdrop-blur">
      <p className="mb-2 font-semibold text-slate-700">{label}</p>
      <div className="mb-1 flex justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          Income
        </span>
        <span className="font-semibold text-slate-800">{fmtCAD(row.income)}</span>
      </div>
      <div className="mb-2 flex justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
          Expenses
        </span>
        <span className="font-semibold text-slate-800">{fmtCAD(row.expenses)}</span>
      </div>
      <div className="flex justify-between gap-4 border-t border-slate-100 pt-1.5">
        <span className="text-slate-500">Cash flow</span>
        <span className={positive ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>
          {positive ? "+" : ""}
          {fmtCAD(row.cashFlow)}
        </span>
      </div>
    </div>
  );
}

function SingleTooltip({
  active,
  payload,
  label,
  formatter,
  dotColor,
  title,
}: ChartTooltipProps & {
  formatter: (v: number) => string;
  dotColor: string;
  title: string;
}) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value;
  if (value === undefined) return null;
  return (
    <div className="min-w-[160px] rounded-xl border border-slate-200 bg-white/95 p-3 text-sm shadow-lg backdrop-blur">
      <p className="mb-2 font-semibold text-slate-700">{label}</p>
      <div className="flex justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: dotColor }} />
          {title}
        </span>
        <span className="font-semibold text-slate-800">{formatter(value)}</span>
      </div>
    </div>
  );
}

export function TrendChartCard({ trend }: Props) {
  const [tab, setTab] = useState<TabKey>("flow");

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const animate = !prefersReducedMotion;

  const data = useMemo<ChartRow[]>(
    () =>
      trend.months.map((m, i) => ({
        month: shortMonth(m),
        income: trend.income[i] ?? 0,
        expenses: trend.expenses[i] ?? 0,
        cashFlow: (trend.income[i] ?? 0) - (trend.expenses[i] ?? 0),
        savingsRate: trend.savingsRate[i] ?? 0,
        netWorth: trend.netWorth[i] ?? 0,
      })),
    [trend]
  );

  // Zero-crossing offset so the savings-rate fill is emerald above 0, rose below.
  const savingsOffset = useMemo(() => {
    const vals = data.map((d) => d.savingsRate);
    const max = Math.max(...vals, 0);
    const min = Math.min(...vals, 0);
    if (max <= 0) return 0;
    if (min >= 0) return 1;
    return max / (max - min);
  }, [data]);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl">
      {/* Header: title + tab switcher */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-700">6-Month Trends</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {TABS.find((t) => t.key === tab)?.label}
          </p>
        </div>
        <div
          className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
          role="tablist"
          aria-label="Trend metric"
        >
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={[
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-all",
                tab === t.key
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-600 hover:bg-white",
              ].join(" ")}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart body */}
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          {tab === "flow" ? (
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="trendIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="trendExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#e11d48" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={fmtCompact}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip content={<FlowTooltip />} cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }} />
              <Area
                type="monotone"
                dataKey="income"
                stroke="#059669"
                strokeWidth={2.5}
                fill="url(#trendIncome)"
                dot={false}
                activeDot={{ r: 4, fill: "#059669", stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={animate}
              />
              <Area
                type="monotone"
                dataKey="expenses"
                stroke="#e11d48"
                strokeWidth={2.5}
                fill="url(#trendExpenses)"
                dot={false}
                activeDot={{ r: 4, fill: "#e11d48", stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={animate}
              />
            </AreaChart>
          ) : tab === "savings" ? (
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="trendSavingsStroke" x1="0" y1="0" x2="0" y2="1">
                  <stop offset={savingsOffset} stopColor="#10b981" stopOpacity={1} />
                  <stop offset={savingsOffset} stopColor="#e11d48" stopOpacity={1} />
                </linearGradient>
                <linearGradient id="trendSavingsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset={savingsOffset} stopColor="#10b981" stopOpacity={0.2} />
                  <stop offset={savingsOffset} stopColor="#e11d48" stopOpacity={0.2} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                content={
                  <SingleTooltip formatter={fmtPct} dotColor="#6366f1" title="Savings rate" />
                }
                cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }}
              />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
              <ReferenceLine
                y={20}
                stroke="#6366f1"
                strokeDasharray="4 4"
                label={{
                  value: "Target 20%",
                  position: "insideTopRight",
                  fill: "#6366f1",
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="savingsRate"
                stroke="url(#trendSavingsStroke)"
                strokeWidth={2.5}
                fill="url(#trendSavingsFill)"
                dot={false}
                activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={animate}
              />
            </AreaChart>
          ) : (
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="trendNetWorth" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={fmtCompact}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                width={56}
                domain={["auto", "auto"]}
              />
              <Tooltip
                content={
                  <SingleTooltip formatter={fmtCAD} dotColor="#6366f1" title="Net worth" />
                }
                cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }}
              />
              <Area
                type="monotone"
                dataKey="netWorth"
                stroke="#6366f1"
                strokeWidth={2.5}
                fill="url(#trendNetWorth)"
                dot={false}
                activeDot={{ r: 4, fill: "#6366f1", stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={animate}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
