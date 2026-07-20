import { useState } from "react";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import type {
  ExpenseBreakdownItem,
  NeedsWantsSplit,
} from "../../types/dashboard.types";

interface ExpenseBreakdownCardProps {
  breakdown: ExpenseBreakdownItem[];
  split: NeedsWantsSplit;
}

const SPLIT_CONFIG = [
  { key: "needs" as const, label: "Needs", color: "#6366f1" },
  { key: "wants" as const, label: "Wants", color: "#ec4899" },
  { key: "savings" as const, label: "Savings", color: "#10b981" },
];

export function ExpenseBreakdownCard({ breakdown, split }: ExpenseBreakdownCardProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = breakdown.reduce((s, b) => s + b.actual, 0);
  const topCategories = breakdown.slice(0, 5);

  const splitValues: Record<"needs" | "wants" | "savings", { pct: number; target: number }> = {
    needs: { pct: split.needsPct, target: split.targets.needs },
    wants: { pct: split.wantsPct, target: split.targets.wants },
    savings: { pct: split.savingsPct, target: split.targets.savings },
  };

  const active = activeIndex !== null ? breakdown[activeIndex] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <PieIcon className="h-4 w-4 text-slate-400" />
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Expense Breakdown
        </h3>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="text-4xl">🧾</span>
          <p className="mt-2 text-sm text-slate-500">No expenses recorded this month.</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Donut */}
          <div className="relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie
                  data={breakdown}
                  dataKey="actual"
                  nameKey="categoryName"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="none"
                  onMouseEnter={(_, i) => setActiveIndex(i)}
                  onMouseLeave={() => setActiveIndex(null)}
                  animationDuration={700}
                >
                  {breakdown.map((item, i) => (
                    <Cell
                      key={item.categoryId}
                      fill={item.color}
                      opacity={activeIndex === null || activeIndex === i ? 1 : 0.35}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {/* Center label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              {active ? (
                <>
                  <span className="text-lg">{active.emoji}</span>
                  <span className="text-sm font-bold tabular-nums text-slate-900">
                    {formatCAD(active.actual)}
                  </span>
                  <span className="text-[10px] text-slate-400">{active.categoryName}</span>
                </>
              ) : (
                <>
                  <span className="text-[10px] uppercase tracking-wide text-slate-400">Total</span>
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {formatCAD(total)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top categories with actual vs budgeted */}
          <div className="flex flex-col justify-center gap-2.5">
            {topCategories.map((c, i) => {
              const pct = total > 0 ? (c.actual / total) * 100 : 0;
              return (
                <div key={c.categoryId}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span>{c.emoji}</span>
                      {c.categoryName}
                    </span>
                    <span className="tabular-nums font-medium text-slate-700">
                      {formatCAD(c.actual)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: c.overspent ? "#f43f5e" : c.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, pct)}%` }}
                      transition={{ duration: 0.7, delay: 0.1 + i * 0.05, ease: "easeOut" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 50/30/20 split bars */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          50 / 30 / 20 Split
        </p>
        <div className="flex flex-col gap-2.5">
          {SPLIT_CONFIG.map(({ key, label, color }) => {
            const { pct, target } = splitValues[key];
            const over = pct > target;
            return (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{label}</span>
                  <span className="tabular-nums text-slate-500">
                    <span className={over ? "font-semibold text-rose-600" : "font-semibold text-slate-700"}>
                      {pct.toFixed(0)}%
                    </span>{" "}
                    / {target}%
                  </span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  {/* target marker */}
                  <div
                    className="absolute top-0 z-10 h-full w-0.5 bg-slate-400/70"
                    style={{ left: `${Math.min(100, target)}%` }}
                  />
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: over ? "#f43f5e" : color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, pct)}%` }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
