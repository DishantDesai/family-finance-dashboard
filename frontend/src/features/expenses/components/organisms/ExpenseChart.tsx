import { useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { PeriodSelector } from "@/shared/molecules/PeriodSelector/PeriodSelector";
import { periodLabel } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import type { Expense } from "../../types/expense.types";

const FALLBACK_COLOR = "#64748b";
const MAX_CATEGORIES = 5;

function AreaTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s: number, p: any) => s + (p.value || 0), 0);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm min-w-[160px]">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      {[...payload].reverse().map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4 mb-1">
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.fill }} />
            {p.name}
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

interface ExpenseChartProps {
  expenses: Expense[];
  allExpenses: Expense[];
  period: Period;
  onPeriodChange: (p: Period) => void;
}

export function ExpenseChart({ expenses, allExpenses, period, onPeriodChange }: ExpenseChartProps) {
  const isSingleMonth = period.type === "month";

  const topCategories = useMemo(() => {
    const totals: Record<string, { name: string; color: string; emoji: string; total: number }> = {};
    for (const e of expenses) {
      const id = e.categoryId?._id ?? "__uncategorized__";
      if (!totals[id]) {
        totals[id] = {
          name: e.categoryId?.name ?? "Uncategorized",
          color: e.categoryId?.color ?? FALLBACK_COLOR,
          emoji: e.categoryId?.emoji ?? "📦",
          total: 0,
        };
      }
      totals[id].total += e.amount;
    }
    return Object.entries(totals)
      .sort(([, a], [, b]) => b.total - a.total)
      .map(([id, meta]) => ({ id, ...meta }));
  }, [expenses]);

  const topN = topCategories.slice(0, MAX_CATEGORIES);
  const hasOther = topCategories.length > MAX_CATEGORIES;
  const topIds = useMemo(() => new Set(topN.map((c) => c.id)), [topN]);

  const areaData = useMemo(() => {
    const byMonth: Record<string, Record<string, number>> = {};
    for (const e of expenses) {
      if (!byMonth[e.month]) byMonth[e.month] = {};
      const id = e.categoryId?._id ?? "__uncategorized__";
      const key = topIds.has(id) ? id : "__other__";
      byMonth[e.month][key] = (byMonth[e.month][key] ?? 0) + e.amount;
    }
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, cats]) => ({
        month: new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-CA", {
          month: "short", year: "2-digit",
        }),
        ...cats,
      }));
  }, [expenses, topIds]);

  const donutData = useMemo(() => {
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    return topCategories.map((c) => ({
      name: `${c.emoji} ${c.name}`,
      value: c.total,
      fill: c.color,
      percent: total > 0 ? Math.round((c.total / total) * 100) : 0,
    }));
  }, [topCategories, expenses]);

  const allMonths = useMemo(() => allExpenses.map((e) => e.month), [allExpenses]);

  if (expenses.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-sm font-semibold text-slate-700">Expense Breakdown</p>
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
          <div className="flex flex-col gap-3 min-w-[180px]">
            {donutData.map((entry) => (
              <div key={entry.name} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: entry.fill }} />
                  <span className="text-sm text-slate-600 truncate max-w-[120px]">{entry.name}</span>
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
          <AreaChart data={areaData} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <defs>
              {topN.map((cat) => (
                <linearGradient key={cat.id} id={`grad-${cat.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={cat.color} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={cat.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => formatCADCompact(v)} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={64} />
            <Tooltip content={<AreaTooltip />} />
            <Legend
              formatter={(v) => {
                if (v === "__other__") return <span className="text-xs text-slate-500">Other</span>;
                const cat = topN.find((c) => c.id === v);
                return <span className="text-xs text-slate-500">{cat ? `${cat.emoji} ${cat.name}` : v}</span>;
              }}
            />
            {topN.map((cat) => (
              <Area key={cat.id} type="monotone" dataKey={cat.id} name={cat.id} stackId="1"
                stroke={cat.color} strokeWidth={1.5} fill={`url(#grad-${cat.id})`} />
            ))}
            {hasOther && (
              <Area type="monotone" dataKey="__other__" name="__other__" stackId="1"
                stroke={FALLBACK_COLOR} strokeWidth={1.5} fill={FALLBACK_COLOR} fillOpacity={0.1} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
