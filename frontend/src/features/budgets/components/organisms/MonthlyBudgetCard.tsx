import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import {
  useMonthlyBudget,
  useMonthlyBudgetMutation,
} from "../../hooks/useBudgets";

export function MonthlyBudgetCard() {
  const { data: monthlyBudget, isLoading } = useMonthlyBudget();
  const mutation = useMonthlyBudgetMutation();
  const [inputValue, setInputValue] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (monthlyBudget) {
      setInputValue(String(monthlyBudget.totalBudget));
    }
  }, [monthlyBudget]);

  const handleSave = async () => {
    const amount = parseFloat(inputValue);
    if (isNaN(amount) || amount < 0) {
      toast.error("Please enter a valid budget amount.");
      return;
    }
    try {
      await mutation.mutateAsync({ totalBudget: amount });
      toast.success("Monthly budget cap updated.");
      setIsEditing(false);
    } catch {
      toast.error("Failed to update budget.");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-800">
            Overall Budget Cap
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Permanent total spending limit (applies every month)
          </p>
        </div>
        {!isEditing && (
          <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-10 w-48" />
      ) : isEditing ? (
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Input
              label="Total Budget (₹)"
              type="number"
              step="0.01"
              min="0"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="flex gap-2 pb-0.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsEditing(false);
                setInputValue(String(monthlyBudget?.totalBudget ?? ""));
              }}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} loading={mutation.isPending}>
              <Save className="h-3.5 w-3.5" />
              Save
            </Button>
          </div>
        </div>
      ) : (
        <AmountDisplay
          amount={monthlyBudget?.totalBudget ?? 0}
          className="text-3xl font-bold"
        />
      )}

      {monthlyBudget?.notes && (
        <p className="text-xs text-slate-400 mt-2 italic">
          {monthlyBudget.notes}
        </p>
      )}
    </div>
  );
}
