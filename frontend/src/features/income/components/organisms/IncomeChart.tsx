import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { periodLabel } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import { PeriodSelector } from "@/shared/molecules/PeriodSelector/PeriodSelector";
import type { Income } from "../../types/income.types";

const TYPE_COLORS: Record<string, string> = {
  salary: "#16a34a",
  bonus: "#ca8a04",
  dividend: "#0d9488",
  other: "#64748b",
};
const TYPE_LABELS: Record<string, string> = {
  salary: "Salary",
  bonus: "Bonus",
  dividend: "Dividend",
  other: "Other",
};
const ALL_TYPES = ["salary", "bonus", "dividend", "other"] as const;

function BarTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s: number, p: any) => s + (p.value || 0), 0);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm min-w-[160px]">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4 mb-1">
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.fill }} />
            {TYPE_LABELS[p.dataKey] ?? p.dataKey}
          </span>
          <span className="font-medium text-slate-700">{formatCAD(p.value)}</span>
        </div>
      ))}
      <div className="mt-2 border-t border-slate-100 pt-2 flex justify-between font-semibold text-slate-800">
        <span>Total</span><span>{formatCAD(total)}</span>
      </div>
    </div>
  );
}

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
  income: Income[];
  allIncome: Income[];
  period: Period;
  onPeriodChange: (p: Period) => void;
}

export function IncomeChart({ income, allIncome, period, onPeriodChange }: IncomeChartProps) {
  const isSingleMonth = period.type === "month";

  const chartData = useMemo(() => {
    const byMonth: Record<string, Record<string, number>> = {};
    for (const item of income) {
      if (!byMonth[item.month]) byMonth[item.month] = { salary: 0, bonus: 0, dividend: 0, other: 0 };
      byMonth[item.month][item.type] = (byMonth[item.month][item.type] ?? 0) + item.amount;
    }
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, types]) => ({
        month: new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-CA", {
          month: "short", year: "2-digit",
        }),
        ...types,
      }));
  }, [income]);

  const donutData = useMemo(() => {
    const totals: Record<string, number> = { salary: 0, bonus: 0, dividend: 0, other: 0 };
    for (const item of income) totals[item.type] = (totals[item.type] ?? 0) + item.amount;
    const total = Object.values(totals).reduce((s, v) => s + v, 0);
    return ALL_TYPES
      .filter((t) => totals[t] > 0)
      .map((t) => ({
        name: TYPE_LABELS[t],
        value: totals[t],
        fill: TYPE_COLORS[t],
        percent: total > 0 ? Math.round((totals[t] / total) * 100) : 0,
      }));
  }, [income]);

  const activeTypes = useMemo(
    () => ALL_TYPES.filter((t) => income.some((i) => i.type === t)),
    [income]
  );

  const allMonths = useMemo(() => allIncome.map((i) => i.month), [allIncome]);

  if (income.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-sm font-semibold text-slate-700">Income Breakdown</p>
          <p className="text-xs text-slate-400 mt-0.5">{periodLabel(period)}</p>
        </div>
        <PeriodSelector period={period} onChange={onPeriodChange} allMonths={allMonths} />
      </div>

      {isSingleMonth ? (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={donutData} cx="50%" cy="50%" innerRadius={68} outerRadius={100} paddingAngle={3} dataKey="value">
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
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={chartData} barCategoryGap="30%" margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => formatCADCompact(v)} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={64} />
            <Tooltip content={<BarTooltip />} cursor={{ fill: "#f8fafc" }} />
            <Legend formatter={(v) => <span className="text-xs text-slate-500">{TYPE_LABELS[v] ?? v}</span>} />
            {activeTypes.map((type, i) => (
              <Bar key={type} dataKey={type} stackId="a" fill={TYPE_COLORS[type]} radius={i === activeTypes.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
