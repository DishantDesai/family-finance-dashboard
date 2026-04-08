import { Pencil, Trash2, Calendar } from "lucide-react";
import { Progress } from "@/shared/atoms/Progress/Progress";
import { Badge } from "@/shared/atoms/Badge/Badge";
import { Button } from "@/shared/atoms/Button/Button";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { formatCAD } from "@/lib/helpers/currency";
import { formatDate } from "@/lib/helpers/dates";
import { progressPct, requiredMonthlySavings } from "@/lib/helpers/calculations";
import type { GoalPriority } from "@/lib/constants/enums";
import type { Goal } from "../../types/goal.types";

const priorityColor: Record<GoalPriority, "danger" | "warning" | "success"> = {
  high: "danger",
  medium: "warning",
  low: "success",
};

const priorityBadgeVariant: Record<GoalPriority, "danger" | "warning" | "success"> = {
  high: "danger",
  medium: "warning",
  low: "success",
};

interface GoalCardProps {
  goal: Goal;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}

export function GoalCard({ goal, onEdit, onDelete }: GoalCardProps) {
  const pct = progressPct(goal.savedAmount, goal.targetAmount);
  const monthlySavings = requiredMonthlySavings(
    goal.targetAmount,
    goal.savedAmount,
    goal.targetDate
  );

  return (
    <div
      className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-4 hover:shadow-md transition-shadow"
      style={{ borderLeftColor: goal.color, borderLeftWidth: "4px" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{goal.emoji}</span>
          <div>
            <p className="font-semibold text-slate-800">{goal.name}</p>
            <Badge variant={priorityBadgeVariant[goal.priority]} className="mt-0.5">
              {goal.priority} priority
            </Badge>
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(goal)}
            aria-label="Edit goal"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(goal._id)}
            aria-label="Delete goal"
            className="text-rose-500 hover:text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Progress */}
      <div className="flex flex-col gap-1.5">
        <Progress value={pct} color={priorityColor[goal.priority]} showLabel />
        <div className="flex justify-between text-xs text-slate-500">
          <span>Saved: {formatCAD(goal.savedAmount)}</span>
          <span>Target: {formatCAD(goal.targetAmount)}</span>
        </div>
      </div>

      {/* Monthly savings needed */}
      {goal.status === "active" && goal.savedAmount < goal.targetAmount && (
        <div className="bg-slate-50 rounded-lg px-3 py-2">
          <p className="text-xs text-slate-500">Monthly savings needed</p>
          <AmountDisplay amount={monthlySavings} className="text-sm" />
        </div>
      )}

      {/* Target date */}
      {goal.targetDate && (
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Calendar className="h-3.5 w-3.5" />
          <span>Target: {formatDate(goal.targetDate)}</span>
        </div>
      )}

      {goal.notes && (
        <p className="text-xs text-slate-400 italic truncate">{goal.notes}</p>
      )}
    </div>
  );
}
