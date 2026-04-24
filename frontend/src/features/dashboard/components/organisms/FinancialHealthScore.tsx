import { motion } from "framer-motion";
import type { KpiData, MonthlyBudgetSummary, GoalSummary } from "../../types/dashboard.types";

interface FinancialHealthScoreProps {
  kpis?: KpiData;
  monthlyBudget?: MonthlyBudgetSummary | null;
  goals?: GoalSummary[];
  trackableExpenses?: number;
}

function computeScore(
  kpis: KpiData | undefined,
  monthlyBudget: MonthlyBudgetSummary | null | undefined,
  goals: GoalSummary[] | undefined,
  trackableExpenses: number
): { score: number; breakdown: { label: string; value: number; max: number; color: string }[] } {
  // Savings health: up to 40 pts (20%+ savings rate = full score)
  const savingsScore = kpis
    ? Math.min((kpis.savingsRate / 20) * 40, 40)
    : 0;

  // Budget health: up to 35 pts (under budget = full score)
  let budgetScore = 35;
  if (monthlyBudget && trackableExpenses > 0) {
    const pct = trackableExpenses / monthlyBudget.totalBudget;
    if (pct >= 1) budgetScore = Math.max(0, 35 * (2 - pct));
    else budgetScore = 35;
  } else if (!monthlyBudget) {
    budgetScore = 20; // neutral if no budget set
  }

  // Goal health: up to 25 pts (average progress of active goals)
  const activeGoals = goals?.filter((g) => g.status === "active") ?? [];
  const goalScore = activeGoals.length > 0
    ? (activeGoals.reduce((sum, g) => sum + Math.min(g.savedAmount / g.targetAmount, 1), 0) / activeGoals.length) * 25
    : 15; // neutral if no goals

  const score = Math.round(Math.min(100, Math.max(0, savingsScore + budgetScore + goalScore)));

  return {
    score,
    breakdown: [
      { label: "Savings", value: Math.round(savingsScore), max: 40, color: "#10b981" },
      { label: "Budget", value: Math.round(budgetScore), max: 35, color: "#a78bfa" },
      { label: "Goals", value: Math.round(goalScore), max: 25, color: "#22d3ee" },
    ],
  };
}

function getScoreLabel(score: number): { text: string; color: string } {
  if (score >= 80) return { text: "Excellent", color: "#10b981" };
  if (score >= 60) return { text: "Good", color: "#22d3ee" };
  if (score >= 40) return { text: "Fair", color: "#f59e0b" };
  return { text: "Needs Work", color: "#f43f5e" };
}

// SVG arc gauge: 270° sweep, starts at bottom-left
const RADIUS = 38;
const STROKE_WIDTH = 7;
const SIZE = 100;
const CENTER = SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARC_RATIO = 0.75;
const ARC_LENGTH = CIRCUMFERENCE * ARC_RATIO;
// Gap (25%) sits at the bottom; arc starts at 135° and goes clockwise 270°
const ROTATION = 135;

export function FinancialHealthScore({
  kpis,
  monthlyBudget,
  goals,
  trackableExpenses = 0,
}: FinancialHealthScoreProps) {
  const { score, breakdown } = computeScore(kpis, monthlyBudget, goals, trackableExpenses);
  const { text: label, color: labelColor } = getScoreLabel(score);
  const fillLength = (score / 100) * ARC_LENGTH;

  return (
    <div className="card flex flex-col gap-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
            Financial Health
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">Based on savings, budget & goals</p>
        </div>
        <span
          className="text-xs font-bold px-2.5 py-1 rounded-full"
          style={{ color: labelColor, background: `${labelColor}18`, border: `1px solid ${labelColor}35` }}
        >
          {label}
        </span>
      </div>

      {/* Gauge */}
      <div className="flex items-center gap-6">
        <div className="relative flex-shrink-0">
          <svg width="120" height="80" viewBox="0 0 100 72">
            {/* Track */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="rgba(148,163,184,0.1)"
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
              strokeDashoffset={0}
              strokeLinecap="round"
              transform={`rotate(${ROTATION} ${CENTER} ${CENTER})`}
            />

            {/* Fill — animated */}
            <motion.circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="url(#scoreGrad)"
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
              strokeLinecap="round"
              transform={`rotate(${ROTATION} ${CENTER} ${CENTER})`}
              initial={{ strokeDashoffset: ARC_LENGTH }}
              animate={{ strokeDashoffset: ARC_LENGTH - fillLength }}
              transition={{ duration: 1.4, ease: [0.34, 1.56, 0.64, 1], delay: 0.2 }}
            />

            <defs>
              <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7c3aed" />
                <stop offset="50%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>

            {/* Score text in centre */}
            <text
              x={CENTER}
              y={CENTER + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="white"
              fontSize="16"
              fontWeight="700"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {score}
            </text>
            <text
              x={CENTER}
              y={CENTER + 12}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#64748b"
              fontSize="6"
              fontFamily="Inter, system-ui, sans-serif"
            >
              / 100
            </text>
          </svg>
        </div>

        {/* Breakdown */}
        <div className="flex-1 flex flex-col gap-2.5">
          {breakdown.map((item) => (
            <div key={item.label}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs text-slate-500">{item.label}</span>
                <span className="text-xs font-semibold" style={{ color: item.color }}>
                  {item.value}/{item.max}
                </span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: item.color }}
                  initial={{ width: "0%" }}
                  animate={{ width: `${(item.value / item.max) * 100}%` }}
                  transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
