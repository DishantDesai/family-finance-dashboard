import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import type { InvestmentAccountItem } from "../../types/dashboard.types";

interface NetWorthXrayCardProps {
  netWorth: number;
  investmentAccounts: InvestmentAccountItem[];
}

const TYPE_LABEL: Record<string, string> = {
  registered: "Registered (TFSA/RRSP/FHSA)",
  gic: "GICs",
  savings: "Savings",
};

const TYPE_COLOR: Record<string, string> = {
  registered: "#6366f1",
  gic: "#f59e0b",
  savings: "#10b981",
};

const FALLBACK_COLOR = "#94a3b8";

interface TypeSlice {
  type: string;
  label: string;
  color: string;
  total: number;
  pct: number;
  accounts: InvestmentAccountItem[];
}

/**
 * Opt-in dashboard widget — click net worth to see its composition.
 *
 * Scope note: net worth in this app is entirely investment-account balances
 * (backend/src/handlers/dashboard.ts's netWorthAt() sums PortfolioAccount
 * snapshots only) — there's no liability/debt tracking anywhere in the data
 * model. So this is an asset-composition breakdown by account type
 * (registered/gic/savings, the only granularity DashboardSummary exposes),
 * not an asset-vs-liability split — that data doesn't exist to show honestly.
 */
export function NetWorthXrayCard({ netWorth, investmentAccounts }: NetWorthXrayCardProps) {
  const [expanded, setExpanded] = useState(false);

  const slices = useMemo<TypeSlice[]>(() => {
    const byType = new Map<string, InvestmentAccountItem[]>();
    for (const acc of investmentAccounts) {
      const arr = byType.get(acc.type);
      if (arr) arr.push(acc);
      else byType.set(acc.type, [acc]);
    }
    const total = investmentAccounts.reduce((s, a) => s + a.latestBalance, 0);
    return Array.from(byType.entries())
      .map(([type, accs]) => {
        const sliceTotal = accs.reduce((s, a) => s + a.latestBalance, 0);
        return {
          type,
          label: TYPE_LABEL[type] ?? type,
          color: TYPE_COLOR[type] ?? FALLBACK_COLOR,
          total: sliceTotal,
          pct: total > 0 ? (sliceTotal / total) * 100 : 0,
          accounts: accs.sort((a, b) => b.latestBalance - a.latestBalance),
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [investmentAccounts]);

  return (
    <div className="card">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between text-left"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1">
            Net Worth
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-800">{formatCAD(netWorth)}</p>
        </div>
        <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="h-5 w-5 text-slate-400" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="mt-4 flex flex-col gap-3 pt-4 border-t border-slate-100">
              {slices.length === 0 ? (
                <p className="text-sm text-slate-400">No investment accounts yet.</p>
              ) : (
                <>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {slices.map((s) => (
                      <div
                        key={s.type}
                        style={{ width: `${s.pct}%`, backgroundColor: s.color }}
                        title={`${s.label}: ${s.pct.toFixed(0)}%`}
                      />
                    ))}
                  </div>
                  {slices.map((s) => (
                    <div key={s.type} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="text-sm font-medium text-slate-700 truncate">
                          {s.label}
                        </span>
                        <span className="text-xs text-slate-400 shrink-0">
                          {s.accounts.length} acct{s.accounts.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold tabular-nums text-slate-800">
                          {formatCAD(s.total)}
                        </p>
                        <p className="text-[11px] text-slate-400">{s.pct.toFixed(1)}%</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
