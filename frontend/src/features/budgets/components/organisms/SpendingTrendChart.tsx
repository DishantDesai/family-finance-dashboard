import { useState } from "react";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from "recharts";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { monthShortLabel } from "@/lib/helpers/dates";
import type { TrendResponse, TrendCategory } from "../../types/budget.types";

interface SpendingTrendChartProps {
  data: TrendResponse | undefined;
  isLoading: boolean;
}

interface ChartRow {
  month: string;
  monthLabel: string;
  [categoryName: string]: string | number;
}

/**
 * Multi-series line chart: last 6 months actual per category.
 * Includes a flat ReferenceLine per visible category at its limit,
 * plus filter chips to toggle individual categories.
 */
export function SpendingTrendChart({ data, isLoading }: SpendingTrendChartProps) {
  const [activeIds, setActiveIds] = useState<Set<string> | null>(null);

  if (isLoading) return <Skeleton className="h-80 rounded-2xl" />;

  if (!data || data.categories.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <EmptyState
          title="No trend data yet"
          description="Set a category budget and start logging expenses to see the trend."
          icon="📈"
        />
      </div>
    );
  }

  const visible: TrendCategory[] =
    activeIds === null
      ? data.categories
      : data.categories.filter((c) => activeIds.has(c.categoryId));

  const chartData: ChartRow[] = data.months.map((m) => {
    const row: ChartRow = { month: m, monthLabel: monthShortLabel(m) };
    for (const c of data.categories) {
      const point = c.months.find((p) => p.month === m);
      row[c.name] = point?.actual ?? 0;
    }
    return row;
  });

  const toggle = (id: string) => {
    setActiveIds((prev) => {
      const next = new Set(prev ?? data.categories.map((c) => c.categoryId));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-labelledby="trend-title"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3
            id="trend-title"
            className="text-base font-semibold text-slate-800"
          >
            Spending trend (6 months)
          </h3>
          <p className="text-xs text-slate-500">
            Per-category actual vs limit · yearly budgets show the running total for the year
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {data.categories.map((c) => {
            const isActive = activeIds === null || activeIds.has(c.categoryId);
            return (
              <button
                key={c.categoryId}
                type="button"
                onClick={() => toggle(c.categoryId)}
                aria-pressed={isActive}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition",
                  isActive
                    ? "border-transparent text-white shadow-sm"
                    : "border-slate-200 bg-white/60 text-slate-500 hover:bg-white",
                ].join(" ")}
                style={
                  isActive
                    ? {
                        backgroundColor: c.color,
                      }
                    : undefined
                }
              >
                <span aria-hidden>{c.emoji}</span>
                {c.name}
                {c.period === "yearly" && <span className="opacity-70">· yearly</span>}
              </button>
            );
          })}
        </div>
      </header>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCADCompact(Number(v))}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<TrendTooltip categories={data.categories} />} />
            <Legend
              wrapperStyle={{ fontSize: 11 }}
              iconType="circle"
              formatter={(value) => (
                <span className="text-slate-600">{value}</span>
              )}
            />
            {visible.map((c) => (
              <Line
                key={c.categoryId}
                type="monotone"
                dataKey={c.name}
                stroke={c.color}
                strokeWidth={2.5}
                dot={{ r: 3, strokeWidth: 0, fill: c.color }}
                activeDot={{ r: 5 }}
                animationDuration={900}
              />
            ))}
            {visible.map((c) =>
              c.limit > 0 ? (
                <ReferenceLine
                  key={`ref-${c.categoryId}`}
                  y={c.limit}
                  stroke={c.color}
                  strokeDasharray="4 4"
                  strokeOpacity={0.5}
                  ifOverflow="extendDomain"
                />
              ) : null
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </motion.section>
  );
}

interface TooltipPayload {
  name?: string;
  value?: number;
  color?: string;
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
  categories: TrendCategory[];
}

function TrendTooltip({ active, payload, label, categories }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-700">{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((p) => {
          const cat = categories.find((c) => c.name === p.name);
          const limit = cat?.limit ?? 0;
          const actual = Number(p.value ?? 0);
          const isOver = limit > 0 && actual > limit;
          return (
            <div key={p.name} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: p.color }}
                  aria-hidden
                />
                {p.name}
              </span>
              <span
                className={
                  isOver
                    ? "font-semibold text-rose-600"
                    : "font-medium text-slate-700"
                }
              >
                {formatCAD(actual)}
                {limit > 0 && (
                  <span className="ml-1 text-slate-400">/ {formatCAD(limit)}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
