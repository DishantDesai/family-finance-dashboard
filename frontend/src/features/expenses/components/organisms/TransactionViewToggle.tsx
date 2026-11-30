import { motion } from "framer-motion";
import type { TransactionView } from "./TransactionMonthGroup";

interface TransactionViewToggleProps {
  view: TransactionView;
  onChange: (v: TransactionView) => void;
  counts?: { all: number; income: number; expense: number; journal?: number };
}

const VIEWS: Array<{
  key: TransactionView;
  label: string;
  activeBg: string;
}> = [
  {
    key: "all",
    label: "All",
    activeBg: "bg-gradient-to-r from-indigo-500 to-indigo-600",
  },
  {
    key: "income",
    label: "Income",
    activeBg: "bg-gradient-to-r from-emerald-500 to-emerald-600",
  },
  {
    key: "expense",
    label: "Expense",
    activeBg: "bg-gradient-to-r from-rose-500 to-rose-600",
  },
  {
    key: "journal",
    label: "Journal",
    activeBg: "bg-gradient-to-r from-violet-500 to-violet-600",
  },
];

export function TransactionViewToggle({
  view,
  onChange,
  counts,
}: TransactionViewToggleProps) {
  return (
    <div className="relative inline-grid grid-cols-4 gap-1 p-1 rounded-full bg-slate-100/80 border border-slate-200/80">
      {VIEWS.map((v) => {
        const active = view === v.key;
        const count = counts?.[v.key];
        return (
          <button
            key={v.key}
            type="button"
            onClick={() => onChange(v.key)}
            className="relative z-10 px-4 py-1.5 text-xs font-semibold transition-colors min-w-[88px]"
          >
            {active && (
              <motion.div
                layoutId="view-toggle-bg"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
                className={`absolute inset-0 rounded-full shadow-sm ${v.activeBg}`}
              />
            )}
            <span
              className={[
                "relative z-10 flex items-center justify-center gap-1.5",
                active ? "text-white" : "text-slate-500",
              ].join(" ")}
            >
              {v.label}
              {typeof count === "number" && (
                <span
                  className={[
                    "rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-white/25 text-white" : "bg-slate-200 text-slate-500",
                  ].join(" ")}
                >
                  {count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
