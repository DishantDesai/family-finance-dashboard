import { useState } from "react";
import { useAppSelector, useAppDispatch } from "@/store";
import { setFilterStatus } from "@/store/slices/goalSlice";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import toast from "react-hot-toast";
import { useGoals, useGoalMutation } from "./hooks/useGoals";
import { GoalCardGrid } from "./components/organisms/GoalCardGrid";
import { GoalForm } from "./components/organisms/GoalForm";
import type { Goal } from "./types/goal.types";
import type { GoalStatus } from "@/lib/constants/enums";

const STATUS_TABS: Array<{ value: GoalStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "paused", label: "Paused" },
];

export function GoalsPage() {
  const dispatch = useAppDispatch();
  const filterStatus = useAppSelector((s) => s.goals.filterStatus);

  const { data: goals = [], isLoading } = useGoals(filterStatus);
  const { deleteMutation } = useGoalMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingGoal(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingGoal(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    try {
      await deleteMutation.mutateAsync(deletingId);
      toast.success("Goal deleted.");
    } catch {
      toast.error("Failed to delete goal.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Goals"
        subtitle="Track your family financial goals"
        showMonthPicker={false}
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add Goal
          </Button>
        }
      />

      {/* Status filter tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => dispatch(setFilterStatus(tab.value))}
            className={[
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              filterStatus === tab.value
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-700",
            ].join(" ")}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : (
        <GoalCardGrid
          goals={goals}
          onEdit={handleEdit}
          onDelete={(id) => setDeletingId(id)}
          onAddNew={handleAddNew}
        />
      )}

      <GoalForm open={isFormOpen} onClose={handleCloseForm} goal={editingGoal} />

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Goal"
        message="Are you sure you want to delete this goal? This action cannot be undone."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingId(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
