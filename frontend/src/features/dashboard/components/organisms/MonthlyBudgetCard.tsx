import { Wallet, AlertTriangle } from "lucide-react";
import { Progress } from "@/shared/atoms/Progress/Progress";
import { formatCAD } from "@/lib/helpers/currency";
import { budgetStatus } from "@/lib/helpers/calculations";
import type { MonthlyBudgetSummary } from "../../types/dashboard.types";

interface MonthlyBudgetCardProps {
  monthlyBudget?: MonthlyBudgetSummary | null;
  trackableExpenses: number;
}

export function MonthlyBudgetCard({ monthlyBudget, trackableExpenses }: MonthlyBudgetCardProps) {
  if (!monthlyBudget) {
    return (
      <div className="card flex items-center gap-3 border-dashed border-slate-300">
        <Wallet className="h-5 w-5 text-slate-400" />
        <p className="text-sm text-slate-500">No monthly budget set — go to Budgets to add one.</p>
      </div>
    );
  }

  const pct = (trackableExpenses / monthlyBudget.totalBudget) * 100;
  const status = budgetStatus(pct);

  const statusConfig = {
    safe: { color: "success" as const, textColor: "text-emerald-600", label: "On track" },
    warning: { color: "warning" as const, textColor: "text-amber-600", label: "Near limit" },
    over: { color: "danger" as const, textColor: "text-rose-600", label: "Over budget" },
  };

  const cfg = statusConfig[status];

  return (
    <div
      className={`card ${
        status === "over"
          ? "border-rose-200 bg-rose-50"
          : status === "warning"
          ? "border-amber-200 bg-amber-50"
          : ""
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-slate-500" />
          <span className="text-sm font-semibold text-slate-700">Monthly Budget</span>
        </div>
        <div className="flex items-center gap-1.5">
          {status !== "safe" && <AlertTriangle className={`h-4 w-4 ${cfg.textColor}`} />}
          <span className={`text-xs font-semibold ${cfg.textColor}`}>{cfg.label}</span>
        </div>
      </div>
      <div className="flex items-end justify-between mb-2">
        <div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            {formatCAD(trackableExpenses)}
          </p>
          <p className="text-xs text-slate-500">spent of {formatCAD(monthlyBudget.totalBudget)}</p>
        </div>
        <span className={`text-lg font-bold ${cfg.textColor}`}>{Math.round(pct)}%</span>
      </div>
      <Progress value={pct} max={100} color={cfg.color} />
      <p className="text-xs text-slate-400 mt-2">Excludes Family Support payments</p>
    </div>
  );
}
