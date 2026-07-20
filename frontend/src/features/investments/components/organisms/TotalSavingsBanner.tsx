import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles, AlertTriangle } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { monthLabel } from "@/lib/helpers/dates";
import type { PortfolioSummary } from "../../types/investment.types";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";

interface Props {
  summary: PortfolioSummary | undefined;
  ownerFilter: OwnerFilter;
  isLoading: boolean;
  selectedMonth: string;
}

function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    if (target <= 0) {
      setValue(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const initial = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(initial + (target - initial) * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);

  return value;
}

export function TotalSavingsBanner({
  summary,
  ownerFilter,
  isLoading,
  selectedMonth,
}: Props) {
  const breakdown = (() => {
    if (!summary) return { investments: 0, gics: 0, savings: 0, total: 0 };
    if (ownerFilter === "Family") {
      return {
        investments: summary.investmentTotal,
        gics: summary.gicTotal,
        savings: summary.savingsTotal,
        total: summary.totalSavings,
      };
    }
    const o = summary.byOwner[ownerFilter];
    return {
      investments: o.investments,
      gics: o.gics,
      savings: o.savings,
      total: o.total,
    };
  })();

  const total = breakdown.total;
  const animated = useCountUp(total);

  // Apply a 2% minimum only to categories that actually hold a balance, so a
  // $0 category renders nothing instead of a stray colored sliver.
  const pct = (n: number) =>
    total > 0 && n > 0 ? Math.max(2, Math.round((n / total) * 100)) : 0;

  const alerts = summary?.gicsMaturityAlerts ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-6 text-white shadow-[0_8px_32px_-8px_rgba(79,70,229,0.5)]"
    >
      {/* Decorative circles */}
      <div className="pointer-events-none absolute inset-0 opacity-10">
        <div className="absolute -right-8 -top-8 h-56 w-56 rounded-full border-[26px] border-white" />
        <div className="absolute right-24 bottom-0 h-28 w-28 rounded-full border-[14px] border-white" />
        <div className="absolute left-1/2 -bottom-10 h-40 w-40 rounded-full border-[18px] border-white" />
      </div>

      <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
        {/* Left */}
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-200" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
              Total Savings · {monthLabel(selectedMonth)}
              {ownerFilter !== "Family" && (
                <span className="ml-1 text-white/80">· {ownerFilter}</span>
              )}
            </p>
          </div>

          {isLoading ? (
            <div className="h-11 w-56 animate-pulse rounded-lg bg-white/20" />
          ) : (
            <p className="text-4xl font-bold tracking-tight tabular-nums">
              {formatCAD(animated)}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <SubStat
              label="Investments"
              value={breakdown.investments}
              dotClass="bg-emerald-400"
              loading={isLoading}
            />
            <SubStat
              label="GICs"
              value={breakdown.gics}
              dotClass="bg-amber-400"
              loading={isLoading}
            />
            <SubStat
              label="Savings"
              value={breakdown.savings}
              dotClass="bg-sky-400"
              loading={isLoading}
            />
          </div>
        </div>

        {/* Right: proportional bar */}
        <div className="w-full sm:w-72">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
            Composition
          </p>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10">
            {total > 0 && (
              <>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct(breakdown.investments)}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full bg-emerald-400"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct(breakdown.gics)}%` }}
                  transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
                  className="h-full bg-amber-400"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct(breakdown.savings)}%` }}
                  transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                  className="h-full bg-sky-400"
                />
              </>
            )}
          </div>
        </div>
      </div>

      {alerts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute bottom-4 right-5 flex items-center gap-1.5 rounded-full bg-amber-400/90 px-3 py-1 text-xs font-semibold text-amber-950 shadow-lg"
        >
          <motion.span
            animate={{ opacity: [1, 0.5, 1] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="flex items-center gap-1.5"
          >
            <AlertTriangle className="h-3 w-3" />
            {alerts.length} GIC{alerts.length === 1 ? "" : "s"} maturing soon
          </motion.span>
        </motion.div>
      )}
    </motion.div>
  );
}

function SubStat({
  label,
  value,
  dotClass,
  loading,
}: {
  label: string;
  value: number;
  dotClass: string;
  loading: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${dotClass}`}
      />
      <span className="text-[11px] uppercase tracking-wide text-indigo-200">
        {label}
      </span>
      {loading ? (
        <span className="inline-block h-4 w-14 animate-pulse rounded bg-white/20" />
      ) : (
        <span className="text-sm font-semibold tabular-nums">
          {formatCAD(value)}
        </span>
      )}
    </div>
  );
}
