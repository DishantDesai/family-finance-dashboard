import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { PeriodSelector } from "@/shared/molecules/PeriodSelector/PeriodSelector";
import { periodLabel } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import type { Expense } from "../../types/expense.types";
import type { ExpenseStats } from "../../api/expenses.api";

const FALLBACK_COLOR = "#64748b";
const TREND_COLOR = "#6366f1";

function AreaTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm min-w-[160px]">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      <div className="flex justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-500">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: TREND_COLOR }}
          />
          Total
        </span>
        <span className="font-semibold text-slate-800">
          {formatCAD(p.value)}
        </span>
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
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ background: p.payload.fill }}
        />
        <span className="font-semibold text-slate-700">{p.name}</span>
      </div>
      <p className="text-slate-800 font-bold">{formatCAD(p.value)}</p>
      <p className="text-xs text-slate-400">{p.payload.percent}% of total</p>
    </div>
  );
}

const VISIBLE_DEFAULT = 5;

interface DonutEntry {
  id: string;
  name: string;
  value: number;
  fill: string;
  percent: number;
}

function DonutSection({
  donutData,
  hasActiveFilter,
  activeCategoryId,
  onCategoryClick,
  handleCategoryClick,
}: {
  donutData: DonutEntry[];
  hasActiveFilter: boolean;
  activeCategoryId?: string | null;
  onCategoryClick?: (id: string | null) => void;
  handleCategoryClick: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? donutData : donutData.slice(0, VISIBLE_DEFAULT);
  const hiddenCount = donutData.length - VISIBLE_DEFAULT;

  return (
    <div className="p-5">
      <div className="flex items-center gap-3 mb-4">
        <p className="text-sm font-semibold text-slate-700">
          This Month by Category
        </p>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => onCategoryClick?.(null)}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-2 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 transition-colors"
          >
            Clear filter ×
          </button>
        )}
      </div>
      <div className="flex flex-col md:flex-row items-center gap-6">
        <ResponsiveContainer width="100%" height={200} className="basis-1/3">
          <PieChart>
            <Pie
              data={donutData}
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={3}
              dataKey="value"
              onClick={(entry: any) => handleCategoryClick(entry.id)}
              style={{ cursor: onCategoryClick ? "pointer" : undefined }}
            >
              {donutData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.fill}
                  opacity={hasActiveFilter && activeCategoryId !== entry.id ? 0.25 : 1}
                />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div className="basis-2/3 w-full">
          <div className="grid grid-cols-2 gap-1.5">
            {visible.map((entry) => {
              const isActive = activeCategoryId === entry.id;
              const isDimmed = hasActiveFilter && !isActive;
              return (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => handleCategoryClick(entry.id)}
                  className={[
                    "flex justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left transition-all",
                    isActive ? "ring-1 shadow-sm" : "hover:bg-slate-50",
                    isDimmed ? "opacity-40" : "",
                  ].join(" ")}
                  style={isActive ? { boxShadow: `0 0 0 1px ${entry.fill}`, backgroundColor: `${entry.fill}12` } : undefined}
                >
                  <div className="flex gap-2 min-w-0 items-center">
                    <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: entry.fill }} />
                    <span
                      className={["text-xs truncate max-w-[100px]", isActive ? "font-semibold" : "text-slate-600"].join(" ")}
                      style={isActive ? { color: entry.fill } : undefined}
                    >
                      {entry.name}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-slate-800">{formatCAD(entry.value)}</p>
                    <p className="text-[10px] text-slate-400">{entry.percent}%</p>
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {!expanded && hiddenCount > 0 && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                type="button"
                onClick={() => setExpanded(true)}
                className="mt-2 w-full text-xs text-slate-400 hover:text-indigo-600 transition-colors py-1.5 rounded-lg hover:bg-indigo-50 font-medium"
              >
                + {hiddenCount} more categories
              </motion.button>
            )}
          </AnimatePresence>

          {expanded && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-2 w-full text-xs text-slate-400 hover:text-indigo-600 transition-colors py-1.5 rounded-lg hover:bg-indigo-50 font-medium"
            >
              Show less ↑
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface ExpenseChartProps {
  /** Stats from /expenses/stats — powers the trend area chart */
  stats: ExpenseStats;
  /** Selected month's expenses — powers the donut */
  monthExpenses: Expense[];
  period: Period;
  onPeriodChange: (p: Period) => void;
  activeCategoryId?: string | null;
  onCategoryClick?: (categoryId: string | null) => void;
}

export function ExpenseChart({
  stats,
  monthExpenses,
  period,
  onPeriodChange,
  activeCategoryId,
  onCategoryClick,
}: ExpenseChartProps) {
  // ── Trend area chart (single total line from stats.monthlyTotals) ─────────
  const areaData = useMemo(
    () =>
      stats.monthlyTotals
        .slice()
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((m) => ({
          month: new Date(`${m.month}-01T12:00:00Z`).toLocaleDateString(
            "en-CA",
            { month: "short", year: "2-digit" },
          ),
          total: m.total,
        })),
    [stats.monthlyTotals],
  );

  // ── Donut chart (from selected month's expenses) ──────────────────────────
  const donutCategories = useMemo(() => {
    const totals: Record<
      string,
      { name: string; color: string; emoji: string; total: number }
    > = {};
    const filteredExpenses = monthExpenses.filter(
      (e) => !e.categoryId?.excludeFromTotals,
    );
    for (const e of filteredExpenses) {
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
  }, [monthExpenses]);

  const donutData = useMemo(() => {
    const total = monthExpenses
      .filter((e) => !e.categoryId?.excludeFromTotals)
      .reduce((s, e) => s + e.amount, 0);
    return donutCategories.map((c) => ({
      id: c.id,
      name: `${c.emoji} ${c.name}`,
      value: c.total,
      fill: c.color,
      percent: total > 0 ? Math.round((c.total / total) * 100) : 0,
    }));
  }, [donutCategories, monthExpenses]);

  const hasActiveFilter = Boolean(activeCategoryId);

  function handleCategoryClick(id: string) {
    onCategoryClick?.(activeCategoryId === id ? null : id);
  }

  const hasTrendData = areaData.length > 0;
  const hasDonutData = donutData.length > 0;

  if (!hasTrendData && !hasDonutData) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
      {/* ── Trend chart ───────────────────────────────────────────────────── */}
      {hasTrendData && (
        <div className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <p className="text-sm font-semibold text-slate-700">
                Expense Trend
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {periodLabel(period)}
              </p>
            </div>
            <PeriodSelector period={period} onChange={onPeriodChange} />
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart
              data={areaData}
              margin={{ top: 4, right: 8, bottom: 0, left: 8 }}
            >
              <defs>
                <linearGradient id="grad-total" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={TREND_COLOR}
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="95%"
                    stopColor={TREND_COLOR}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#f1f5f9"
                vertical={false}
              />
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
              <Tooltip content={<AreaTooltip />} />
              <Area
                type="monotone"
                dataKey="total"
                name="Total"
                stroke={TREND_COLOR}
                strokeWidth={2}
                fill="url(#grad-total)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Current month donut ────────────────────────────────────────────── */}
      {hasDonutData && (
        <DonutSection
          donutData={donutData}
          hasActiveFilter={hasActiveFilter}
          activeCategoryId={activeCategoryId}
          onCategoryClick={onCategoryClick}
          handleCategoryClick={handleCategoryClick}
        />
      )}
    </div>
  );
}
