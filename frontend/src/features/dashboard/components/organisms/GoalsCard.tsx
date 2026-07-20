import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { monthLabel } from "@/lib/helpers/dates";
import type { GoalSummaryItem } from "../../types/dashboard.types";

interface GoalsCardProps {
  goals: GoalSummaryItem[];
}

// Semi-circle gauge geometry (180° sweep, flat side down).
const W = 120;
const H = 64;
const R = 50;
const CX = W / 2;
const CY = H;
const ARC_LEN = Math.PI * R; // half circumference

function GoalArc({ goal }: { goal: GoalSummaryItem }) {
  const fill = (Math.min(100, goal.progress) / 100) * ARC_LEN;

  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="relative">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Track */}
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={8}
            strokeLinecap="round"
          />
          {/* Fill */}
          <motion.path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke={goal.color}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={ARC_LEN}
            initial={{ strokeDashoffset: ARC_LEN }}
            animate={{ strokeDashoffset: ARC_LEN - fill }}
            transition={{ duration: 1.1, ease: [0.34, 1.2, 0.64, 1], delay: 0.2 }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="text-lg leading-none">{goal.emoji}</span>
          <span className="text-sm font-bold tabular-nums text-slate-900">
            {goal.progress.toFixed(0)}%
          </span>
        </div>
      </div>

      <p className="mt-1.5 max-w-full truncate text-sm font-semibold text-slate-800">
        {goal.name}
      </p>
      <p className="text-[11px] tabular-nums text-slate-500">
        {formatCAD(goal.savedAmount)} / {formatCAD(goal.targetAmount)}
      </p>

      <span
        className={`mt-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
          goal.onTrack ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
        }`}
      >
        {goal.onTrack ? "On track" : "Behind"}
      </span>

      {goal.requiredMonthlyPace > 0 && (
        <p className="mt-1 text-[10px] text-slate-400">
          {formatCAD(goal.requiredMonthlyPace)}/mo
          {goal.targetDate ? ` · by ${monthLabel(goal.targetDate.slice(0, 7))}` : ""}
        </p>
      )}
    </div>
  );
}

export function GoalsCard({ goals }: GoalsCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-slate-400" />
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Goals
        </h3>
      </div>

      {goals.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="text-4xl">🎯</span>
          <p className="mt-2 text-sm text-slate-500">No active goals yet.</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {goals.map((g) => (
            <GoalArc key={g._id} goal={g} />
          ))}
        </div>
      )}
    </motion.div>
  );
}
