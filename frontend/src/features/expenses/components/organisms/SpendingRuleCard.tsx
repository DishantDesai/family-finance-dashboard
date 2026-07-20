import { useMemo } from "react";
import { motion } from "framer-motion";
import { formatCAD } from "@/lib/helpers/currency";
import type { Expense } from "../../types/expense.types";

interface Props {
  expenses: Expense[]; // current month expenses (populated categoryId with expenseType)
  income: number; // total income this month
  month: string; // e.g. "2026-07" for the heading
}

type BucketColor = "indigo" | "amber" | "emerald" | "rose";

interface Bucket {
  key: string;
  label: string;
  emoji: string;
  amount: number;
  pct: number;
  target: number;
  color: BucketColor;
  overColor: BucketColor;
}

// Static Tailwind tokens per bucket color (dynamic class names get purged, so map explicitly).
const COLOR_TOKENS: Record<
  BucketColor,
  { bar: string; badge: string; marker: string }
> = {
  indigo: {
    bar: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700",
    marker: "bg-indigo-900/40",
  },
  amber: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700",
    marker: "bg-amber-900/40",
  },
  emerald: {
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700",
    marker: "bg-emerald-900/40",
  },
  rose: {
    bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700",
    marker: "bg-rose-900/40",
  },
};

function formatMonthLabel(month: string): string {
  const [year, m] = month.split("-").map(Number);
  if (!year || !m) return month;
  return new Date(year, m - 1, 1).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export function SpendingRuleCard({ expenses, income, month }: Props) {
  const buckets = useMemo<Bucket[]>(() => {
    let needs = 0, wants = 0;
    for (const e of expenses) {
      if (e.categoryId.excludeFromTotals) continue;
      const type = e.categoryId.expenseType ?? "need";
      if (type === "want") wants += e.amount;
      else needs += e.amount;
    }
    const pct = (n: number) => (income > 0 ? (n / income) * 100 : 0);
    return [
      {
        key: "needs",
        label: "Needs",
        emoji: "🏠",
        amount: needs,
        pct: pct(needs),
        target: 50,
        color: "indigo",
        overColor: "rose",
      },
      {
        key: "wants",
        label: "Wants",
        emoji: "🎉",
        amount: wants,
        pct: pct(wants),
        target: 30,
        color: "amber",
        overColor: "rose",
      },
    ];
  }, [expenses, income]);

  const rows = useMemo(
    () =>
      buckets.map((b) => {
        const flagged = b.pct > b.target;
        const statusLabel = flagged ? "Over target" : "On track";
        const activeColor: BucketColor = flagged ? b.overColor : b.color;
        return { ...b, flagged, statusLabel, activeColor };
      }),
    [buckets],
  );

  const issues = rows.filter((r) => r.flagged);
  const hasRoseIssue = issues.some((r) => r.overColor === "rose");
  const summaryTone: BucketColor = hasRoseIssue ? "rose" : "amber";

  const hasIncome = income > 0;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
            <span aria-hidden="true">⚖️</span> Needs vs Wants
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {formatMonthLabel(month)}
          </p>
        </div>

        {hasIncome && (
          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full ${
              issues.length === 0
                ? "bg-emerald-50 text-emerald-700"
                : COLOR_TOKENS[summaryTone].badge
            }`}
          >
            {issues.length === 0
              ? "✓ All within targets"
              : `${issues.length} need${issues.length !== 1 ? "s" : ""} attention`}
          </span>
        )}
      </div>

      {/* Body */}
      {!hasIncome ? (
        <p className="mt-6 mb-2 text-center text-sm text-slate-400">
          Add income for this month to see the breakdown
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          {rows.map((row) => {
            const token = COLOR_TOKENS[row.activeColor];
            const fillWidth = Math.min(row.pct, 100);
            return (
              <div key={row.key} className="flex flex-col gap-1.5">
                {/* Row header */}
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span aria-hidden="true">{row.emoji}</span>
                    <span className="font-semibold text-slate-700">
                      {row.label}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatCAD(row.amount)}
                    </span>
                    <span className="text-slate-400 tabular-nums text-xs">
                      {row.pct.toFixed(1)}%
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      row.flagged
                        ? token.badge
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {row.statusLabel}
                  </span>
                </div>

                {/* Progress bar with target marker */}
                <div className="relative h-2 rounded-full bg-slate-100 overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${token.bar}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${fillWidth}%` }}
                    transition={{
                      duration: 0.7,
                      ease: [0.25, 0.46, 0.45, 0.94],
                    }}
                  />
                  {/* Target marker line */}
                  <div
                    className={`absolute top-0 bottom-0 w-0.5 ${token.marker}`}
                    style={{ left: `${Math.min(row.target, 100)}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[10px] text-slate-400">
                  Target ≤ {row.target}%
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
