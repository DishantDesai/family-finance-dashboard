import { useMemo, type ComponentType } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideProps,
} from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { monthLabel } from "@/lib/helpers/dates";
import type {
  DashboardKpis,
  GoalSummaryItem,
  OverspendingFlag,
  TrendData,
} from "../../types/dashboard.types";

interface InsightsCardProps {
  kpis: DashboardKpis;
  trend: TrendData;
  overspendingFlags: OverspendingFlag[];
  goals: GoalSummaryItem[];
}

type Tone = "positive" | "negative" | "neutral";

interface Insight {
  id: string;
  icon: ComponentType<LucideProps>;
  tone: Tone;
  text: string;
}

const TONE_STYLES: Record<Tone, { icon: string; bg: string }> = {
  positive: { icon: "text-emerald-600", bg: "bg-emerald-50" },
  negative: { icon: "text-rose-600", bg: "bg-rose-50" },
  neutral: { icon: "text-indigo-600", bg: "bg-indigo-50" },
};

function buildInsights(
  kpis: DashboardKpis,
  overspendingFlags: OverspendingFlag[],
  goals: GoalSummaryItem[]
): Insight[] {
  const out: Insight[] = [];

  // 1) Savings rate trajectory
  const srDelta = kpis.savingsRate - kpis.prev.savingsRate;
  if (Math.abs(srDelta) >= 0.5) {
    out.push(
      srDelta > 0
        ? {
            id: "savings-up",
            icon: TrendingUp,
            tone: "positive",
            text: `Savings rate improved from ${kpis.prev.savingsRate.toFixed(0)}% to ${kpis.savingsRate.toFixed(0)}% — great progress.`,
          }
        : {
            id: "savings-down",
            icon: TrendingDown,
            tone: "negative",
            text: `Savings rate slipped from ${kpis.prev.savingsRate.toFixed(0)}% to ${kpis.savingsRate.toFixed(0)}% — worth a look.`,
          }
    );
  }

  // 2) Most severe overspending flag
  const worst =
    overspendingFlags.find((f) => f.severity === "alert") ??
    overspendingFlags.find((f) => f.severity === "warning") ??
    overspendingFlags[0];
  if (worst) {
    const overPct =
      worst.budgeted > 0
        ? Math.round(((worst.actual - worst.budgeted) / worst.budgeted) * 100)
        : 0;
    out.push({
      id: "overspend",
      icon: AlertTriangle,
      tone: "negative",
      text:
        overPct > 0
          ? `${worst.emoji} ${worst.categoryName} is ${overPct}% over its ${worst.budgetPeriod === "yearly" ? "yearly " : ""}budget (${worst.triggers.length} signal${worst.triggers.length > 1 ? "s" : ""} tripped).`
          : `${worst.emoji} ${worst.categoryName} tripped ${worst.triggers.length} overspend signal${worst.triggers.length > 1 ? "s" : ""} this month.`,
    });
  }

  // 3) A goal that's on track
  const onTrackGoal = goals.find((g) => g.onTrack && g.progress < 100);
  if (onTrackGoal) {
    const by = onTrackGoal.targetDate
      ? ` by ${monthLabel(onTrackGoal.targetDate.slice(0, 7))}`
      : "";
    out.push({
      id: "goal",
      icon: Target,
      tone: "positive",
      text: `${onTrackGoal.emoji} ${onTrackGoal.name} is on track — ${formatCAD(onTrackGoal.requiredMonthlyPace)}/mo hits target${by}.`,
    });
  }

  // 4) Net worth movement
  const nwDelta = kpis.netWorth - kpis.prev.netWorth;
  if (Math.abs(nwDelta) >= 1 && kpis.prev.netWorth > 0) {
    const pct = (nwDelta / kpis.prev.netWorth) * 100;
    out.push(
      nwDelta >= 0
        ? {
            id: "nw-up",
            icon: TrendingUp,
            tone: "positive",
            text: `Net worth grew ${formatCAD(nwDelta)} this month (▲${pct.toFixed(1)}%).`,
          }
        : {
            id: "nw-down",
            icon: TrendingDown,
            tone: "negative",
            text: `Net worth dipped ${formatCAD(Math.abs(nwDelta))} this month (▼${Math.abs(pct).toFixed(1)}%).`,
          }
    );
  }

  // 5) Budget adherence closer
  out.push(
    kpis.budgetAdherence <= 100
      ? {
          id: "budget",
          icon: Sparkles,
          tone: "positive",
          text: `You're under budget at ${kpis.budgetAdherence.toFixed(0)}% of your limit — nicely disciplined.`,
        }
      : {
          id: "budget",
          icon: AlertTriangle,
          tone: "negative",
          text: `Spending is at ${kpis.budgetAdherence.toFixed(0)}% of budget — ${formatCAD(kpis.totalExpenses)} out the door.`,
        }
  );

  return out.slice(0, 5);
}

export function InsightsCard({ kpis, trend, overspendingFlags, goals }: InsightsCardProps) {
  // trend is available for future spark visuals; insights derive from KPIs/flags/goals.
  void trend;
  const insights = useMemo(
    () => buildInsights(kpis, overspendingFlags, goals),
    [kpis, overspendingFlags, goals]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      {/* subtle animated glow border accent */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-emerald-400"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.8 }}
        style={{ transformOrigin: "left" }}
      />

      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-slate-400" />
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Insights
        </h3>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {insights.map((ins, i) => {
          const Icon = ins.icon;
          const styles = TONE_STYLES[ins.tone];
          return (
            <motion.div
              key={ins.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.15 + i * 0.08 }}
              className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3"
            >
              <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${styles.bg}`}>
                <Icon className={`h-4 w-4 ${styles.icon}`} />
              </span>
              <p className="text-sm leading-snug text-slate-700">{ins.text}</p>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
