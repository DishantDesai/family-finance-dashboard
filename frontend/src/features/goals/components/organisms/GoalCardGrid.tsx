import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import type { Goal } from "../../types/goal.types";
import { GoalCard } from "./GoalCard";

interface GoalCardGridProps {
  goals: Goal[];
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
  onAddNew: () => void;
}

export function GoalCardGrid({ goals, onEdit, onDelete, onAddNew }: GoalCardGridProps) {
  if (goals.length === 0) {
    return (
      <EmptyState
        title="No goals found"
        description="Start by adding a financial goal to track your progress."
        icon="🎯"
        action={{ label: "Add Goal", onClick: onAddNew }}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {goals.map((goal) => (
        <GoalCard key={goal._id} goal={goal} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </div>
  );
}
