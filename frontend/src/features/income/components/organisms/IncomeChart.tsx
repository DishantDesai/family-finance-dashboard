import { useMemo, useState } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { periodLabel } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import { PeriodSelector } from "@/shared/molecules/PeriodSelector/PeriodSelector";
import type { IncomeStats } from "../../api/income.api";

const TYPE_COLORS: Record<string, string> = {
  salary: "#16a34a",
  bonus: "#ca8a04",
  dividend: "#0d9488",
  other: "#64748b",
};
const TYPE_LABELS: Record<string, string> = {
  salary: "Salary", bonus: "Bonus", dividend: "Dividend", other: "Other",
};
const ALL_TYPES = ["salary", "bonus", "dividend", "other"] as const;
type IncomeTypeKey = typeof ALL_TYPES[number];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function AreaTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const current = payload.find((p: any) => p.dataKey === "total");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prior = payload.find((p: any) => p.dataKey === "priorTotal");
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm min-w-[180px]">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      {current && (
        <div className="flex justify-between gap-4 mb-1">
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            This period
          </span>
          <span className="font-semibold text-slate-800">{formatCAD(current.value)}</span>
        </div>
      )}
      {prior && prior.value > 0 && (
        <div className="flex justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="inline-block h-2 w-2 rounded-full bg-slate-400" />
            Last year
          </span>
          <span className="font-medium text-slate-500">{formatCAD(prior.value)}</span>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function DonutTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm">
      <div className="flex items-center gap-2 mb-1">
        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: p.payload.fill }} />
        <span className="font-semibold text-slate-700">{p.name}</span>
      </div>
      <p className="text-slate-800 font-bold">{formatCAD(p.value)}</p>
      <p className="text-xs text-slate-400">{p.payload.percent}% of total</p>
    </div>
  );
}

interface IncomeChartProps {
  stats: IncomeStats;
  period: Period;
  onPeriodChange: (p: Period) => void;
}

export function IncomeChart({ stats, period, onPeriodChange }: IncomeChartProps) {
  const [showPriorYear, setShowPriorYear] = useState(true);
  const isSingleMonth = period.type === "month";

  const allMonths = useMemo(
    () => stats.monthlyTotals.map((m) => m.month),
    [stats.monthlyTotals]
  );

  // Build chart data merging current + prior year by aligned month
  const chartData = useMemo(() => {
    const priorMap = new Map(stats.priorYearTotals.map((p) => [p.month, p.total]));
    return stats.monthlyTotals.map((m) => ({
      month: new Date(`${m.month}-01T12:00:00Z`).toLocaleDateString("en-CA", {
        month: "short", year: "2-digit",
      }),
      total: m.total,
      priorTotal: priorMap.get(m.month) ?? 0,
    }));
  }, [stats.monthlyTotals, stats.priorYearTotals]);

  // Donut data for single-month
  const donutData = useMemo(() => {
    if (!isSingleMonth || stats.monthlyTotals.length === 0) return [];
    const m = stats.monthlyTotals[0];
    const totalVal = m.total;
    return ALL_TYPES
      .filter((t) => m[t] > 0)
      .map((t: IncomeTypeKey) => ({
        name: TYPE_LABELS[t],
        value: m[t],
        fill: TYPE_COLORS[t],
        percent: totalVal > 0 ? Math.round((m[t] / totalVal) * 100) : 0,
      }));
  }, [stats.monthlyTotals, isSingleMonth]);

  const hasPriorData = stats.priorYearTotals.length > 0 && stats.priorYearTotals.some((p) => p.total > 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-sm font-semibold text-slate-700">Income Overview</p>
          <p className="text-xs text-slate-400 mt-0.5">{periodLabel(period)}</p>
        </div>
        <div className="flex items-center gap-3">
          {!isSingleMonth && hasPriorData && (
            <button
              onClick={() => setShowPriorYear((v) => !v)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                showPriorYear
                  ? "bg-slate-100 border-slate-200 text-slate-600 font-medium"
                  : "border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              vs Last Year
            </button>
          )}
          <PeriodSelector period={period} onChange={onPeriodChange} allMonths={allMonths} />
        </div>
      </div>

      {stats.monthlyTotals.length === 0 ? (
        <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
          No income data for this period
        </div>
      ) : isSingleMonth ? (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={donutData}
                cx="50%" cy="50%"
                innerRadius={68} outerRadius={100}
                paddingAngle={3}
                dataKey="value"
              >
                {donutData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
              </Pie>
              <Tooltip content={<DonutTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-col gap-3 min-w-[160px]">
            {donutData.map((entry) => (
              <div key={entry.name} className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: entry.fill }} />
                  <span className="text-sm text-slate-600">{entry.name}</span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-800">{formatCAD(entry.value)}</p>
                  <p className="text-xs text-slate-400">{entry.percent}%</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="priorGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.1} />
                <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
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
              tickFormatter={(v) => formatCADCompact(v)}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<AreaTooltip />} cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }} />
            {showPriorYear && hasPriorData && (
              <Area
                type="monotone"
                dataKey="priorTotal"
                stroke="#94a3b8"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                fill="url(#priorGradient)"
                dot={false}
                activeDot={{ r: 3, fill: "#94a3b8" }}
              />
            )}
            <Area
              type="monotone"
              dataKey="total"
              stroke="#10b981"
              strokeWidth={2.5}
              fill="url(#incomeGradient)"
              dot={false}
              activeDot={{ r: 4, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>

  );
}
