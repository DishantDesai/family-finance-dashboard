import { useState } from "react";
import { Pencil, Check, X } from "lucide-react";
import toast from "react-hot-toast";
import { Progress } from "@/shared/atoms/Progress/Progress";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { CategoryBadge } from "@/shared/molecules/CategoryBadge/CategoryBadge";
import { formatCAD } from "@/lib/helpers/currency";
import { categoryBudgetStatus } from "@/lib/helpers/calculations";
import { useBudgetMutation } from "../../hooks/useBudgets";
import type { BudgetStatus } from "../../types/budget.types";

const statusToProgressColor = {
  safe: "success" as const,
  warning: "warning" as const,
  over: "danger" as const,
};

interface CategoryBudgetCardProps {
  budgetStatus: BudgetStatus;
  month: string;
}

export function CategoryBudgetCard({ budgetStatus, month }: CategoryBudgetCardProps) {
  const { upsertMutation } = useBudgetMutation();
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(String(budgetStatus.budgetAmount));

  const status = categoryBudgetStatus(budgetStatus.utilizationPct);
  const progressColor = statusToProgressColor[status];

  const handleSave = async () => {
    const amount = parseFloat(inputValue);
    if (isNaN(amount) || amount < 0) {
      toast.error("Please enter a valid amount.");
      return;
    }
    try {
      await upsertMutation.mutateAsync({
        categoryId: budgetStatus.categoryId._id,
        month,
        budgetAmount: amount,
      });
      toast.success("Budget updated.");
      setIsEditing(false);
    } catch {
      toast.error("Failed to update budget.");
    }
  };

  const handleCancel = () => {
    setInputValue(String(budgetStatus.budgetAmount));
    setIsEditing(false);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <CategoryBadge
          emoji={budgetStatus.categoryId.emoji}
          name={budgetStatus.categoryId.name}
          color={budgetStatus.categoryId.color}
        />
        {!isEditing && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(true)}
            aria-label="Edit budget"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {isEditing ? (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            step="0.01"
            min="0"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="flex-1"
            placeholder="0.00"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSave}
            loading={upsertMutation.isPending}
          >
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            <X className="h-3.5 w-3.5 text-rose-500" />
          </Button>
        </div>
      ) : (
        <div className="flex justify-between text-sm">
          <div>
            <p className="text-xs text-slate-400">Budget</p>
            <p className="font-semibold text-slate-700">{formatCAD(budgetStatus.budgetAmount)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Spent</p>
            <p
              className={`font-semibold ${
                status === "over"
                  ? "text-rose-600"
                  : status === "warning"
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            >
              {formatCAD(budgetStatus.actual)}
            </p>
          </div>
        </div>
      )}

      <Progress
        value={budgetStatus.utilizationPct}
        color={progressColor}
        showLabel
      />
    </div>
  );
}
