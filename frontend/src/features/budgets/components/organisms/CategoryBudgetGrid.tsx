import { useState } from "react";
import toast from "react-hot-toast";
import { PlusCircle } from "lucide-react";
import { Button } from "@/shared/atoms/Button/Button";
import { CategoryBadge } from "@/shared/molecules/CategoryBadge/CategoryBadge";
import { Input } from "@/shared/atoms/Input/Input";
import { useBudgetMutation } from "../../hooks/useBudgets";
import { CategoryBudgetCard } from "./CategoryBudgetCard";
import type { BudgetStatus } from "../../types/budget.types";

interface UnbudgetedCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

interface CategoryBudgetGridProps {
  budgetStatuses: BudgetStatus[];
  unbudgetedCategories: UnbudgetedCategory[];
  month: string;
}

interface SetBudgetCardProps {
  category: UnbudgetedCategory;
  month: string;
}

function SetBudgetCard({ category, month }: SetBudgetCardProps) {
  const { upsertMutation } = useBudgetMutation();
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState("");

  const handleSave = async () => {
    const amount = parseFloat(value);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount.");
      return;
    }
    try {
      await upsertMutation.mutateAsync({
        categoryId: category._id,
        month,
        budgetAmount: amount,
      });
      toast.success("Budget set.");
      setIsOpen(false);
      setValue("");
    } catch {
      toast.error("Failed to set budget.");
    }
  };

  return (
    <div className="bg-slate-50 rounded-xl border border-dashed border-slate-300 p-4 flex flex-col gap-3">
      <CategoryBadge emoji={category.emoji} name={category.name} color={category.color} />
      {isOpen ? (
        <div className="flex gap-2 items-center">
          <Input
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="flex-1"
          />
          <Button size="sm" onClick={handleSave} loading={upsertMutation.isPending}>
            Set
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="text-slate-500 justify-start"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          Set Budget
        </Button>
      )}
    </div>
  );
}

export function CategoryBudgetGrid({
  budgetStatuses,
  unbudgetedCategories,
  month,
}: CategoryBudgetGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {budgetStatuses.map((bs) => (
        <CategoryBudgetCard key={bs._id} budgetStatus={bs} month={month} />
      ))}
      {unbudgetedCategories.map((cat) => (
        <SetBudgetCard key={cat._id} category={cat} month={month} />
      ))}
    </div>
  );
}
