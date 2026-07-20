import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, HeartPulse } from "lucide-react";
import type {
  HealthGrade,
  HealthScore,
  GoalSummaryItem,
  OverspendingFlag,
  TrendData,
} from "../../types/dashboard.types";
import { useCountUp } from "../../hooks/useCountUp";
import { Sparkline } from "../atoms/Sparkline";

interface FinancialHealthCardProps {
  health: HealthScore;
  trend: TrendData;
  budgetAdherence: number;
  netWorth: number;
  prevNetWorth: number;
  goals: GoalSummaryItem[];
  overspendingFlags: OverspendingFlag[];
}

const GRADE_STYLES: Record<
  HealthGrade,
  { text: string; bg: string; ring: string; glow: string; label: string }
> = {
  A: { text: "text-emerald-600", bg: "bg-emerald-50", ring: "ring-emerald-200", glow: "#10b981", label: "Excellent" },
  B: { text: "text-indigo-600", bg: "bg-indigo-50", ring: "ring-indigo-200", glow: "#6366f1", label: "Healthy" },
  C: { text: "text-amber-600", bg: "bg-amber-50", ring: "ring-amber-200", glow: "#f59e0b", label: "Fair" },
  D: { text: "text-orange-600", bg: "bg-orange-50", ring: "ring-orange-200", glow: "#f97316", label: "At Risk" },
  F: { text: "text-rose-600", bg: "bg-rose-50", ring: "ring-rose-200", glow: "#f43f5e", label: "Needs Work" },
};

const SEVERITY_BADGE: Record<OverspendingFlag["severity"], string> = {
  flag: "bg-amber-100 text-amber-700",
  warning: "bg-orange-100 text-orange-700",
  alert: "bg-rose-100 text-rose-700",
};

function dotColor(score: number): string {
  if (score >= 75) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

export function FinancialHealthCard({
  health,
  trend,
  budgetAdherence,
  netWorth,
  prevNetWorth,
  goals,
  overspendingFlags,
}: FinancialHealthCardProps) {
  const animatedScore = useCountUp(health.overall, 1100);
  const style = GRADE_STYLES[health.grade];

  const goalsOnTrack = goals.filter((g) => g.onTrack).length;
  const netWorthUp = netWorth >= prevNetWorth;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      {/* Ambient grade glow */}
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: style.glow }}
      />

      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HeartPulse className="h-4 w-4 text-slate-400" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Financial Health
          </h3>
        </div>
      </div>

      {/* Score + grade */}
      <div className="relative mt-3 flex items-end gap-4">
        <div className="flex items-baseline">
          <span className="text-5xl font-bold tracking-tight tabular-nums text-slate-900">
            {Math.round(animatedScore)}
          </span>
          <span className="ml-1 text-lg font-medium text-slate-400">/100</span>
        </div>
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 18 }}
          className={`mb-1 flex flex-col items-center rounded-xl px-3 py-1 ring-1 ${style.bg} ${style.ring}`}
        >
          <span className={`text-2xl font-black leading-none ${style.text}`}>
            {health.grade}
          </span>
          <span className={`text-[9px] font-semibold uppercase tracking-wide ${style.text}`}>
            {style.label}
          </span>
        </motion.div>
      </div>

      {/* Vital tiles */}
      <div className="relative mt-5 flex flex-1 flex-col gap-2.5">
        {/* Savings rate + sparkline */}
        <VitalRow
          emoji="💰"
          label="Savings Rate"
          score={health.savings}
          right={
            <Sparkline
              data={trend.savingsRate}
              color="#10b981"
              width={80}
              height={26}
            />
          }
        />
        {/* Budget */}
        <VitalRow
          emoji="📊"
          label="Budget"
          score={health.budget}
          right={
            <span className="text-sm font-semibold tabular-nums text-slate-700">
              {budgetAdherence.toFixed(0)}%
            </span>
          }
        />
        {/* Net worth + trend arrow */}
        <VitalRow
          emoji="🏦"
          label="Net Worth"
          score={health.networth}
          right={
            <span
              className={`inline-flex items-center gap-0.5 text-sm font-semibold ${
                netWorthUp ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {netWorthUp ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5" />
              )}
              {health.networth}
            </span>
          }
        />
        {/* Goals */}
        <VitalRow
          emoji="🎯"
          label="Goals"
          score={health.goals}
          right={
            <span className="text-sm font-semibold tabular-nums text-slate-700">
              {goalsOnTrack}/{goals.length} on track
            </span>
          }
        />
      </div>

      {/* Overspending flags */}
      {overspendingFlags.length > 0 && (
        <div className="relative mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Watchlist
          </p>
          <div className="flex flex-col gap-1.5">
            {overspendingFlags.slice(0, 3).map((f) => (
              <div key={f.categoryName} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <span>{f.emoji}</span>
                  {f.categoryName}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${SEVERITY_BADGE[f.severity]}`}
                >
                  {f.severity}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function VitalRow({
  emoji,
  label,
  score,
  right,
}: {
  emoji: string;
  label: string;
  score: number;
  right: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50/80 px-3 py-2">
      <div className="flex items-center gap-2">
        <span className={`h-1.5 w-1.5 rounded-full ${dotColor(score)}`} />
        <span className="text-sm">{emoji}</span>
        <span className="text-sm font-medium text-slate-600">{label}</span>
      </div>
      {right}
    </div>
  );
}
