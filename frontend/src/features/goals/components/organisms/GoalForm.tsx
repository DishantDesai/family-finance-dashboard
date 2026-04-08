import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { EmojiPicker } from "@/shared/molecules/EmojiPicker/EmojiPicker";
import { GOAL_CATEGORIES, GOAL_STATUSES, GOAL_PRIORITIES } from "@/lib/constants/enums";
import type { GoalCategory, GoalStatus, GoalPriority } from "@/lib/constants/enums";
import { useGoalMutation } from "../../hooks/useGoals";
import type { Goal, CreateGoalDto } from "../../types/goal.types";

interface GoalFormProps {
  open: boolean;
  onClose: () => void;
  goal?: Goal | null;
}

const defaultForm: CreateGoalDto = {
  name: "",
  targetAmount: 0,
  savedAmount: 0,
  targetDate: "",
  priority: "medium",
  category: "other",
  status: "active",
  emoji: "🎯",
  color: "#6366f1",
  notes: "",
};

export function GoalForm({ open, onClose, goal }: GoalFormProps) {
  const { createMutation, updateMutation } = useGoalMutation();
  const isEditing = Boolean(goal);
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (goal) {
      setForm({
        name: goal.name,
        targetAmount: goal.targetAmount,
        savedAmount: goal.savedAmount,
        targetDate: goal.targetDate ?? "",
        priority: goal.priority,
        category: goal.category,
        status: goal.status,
        emoji: goal.emoji,
        color: goal.color,
        notes: goal.notes ?? "",
      });
    } else {
      setForm(defaultForm);
    }
  }, [goal, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || form.targetAmount <= 0) {
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateGoalDto = {
      ...form,
      targetDate: form.targetDate || undefined,
    };

    try {
      if (isEditing && goal) {
        await updateMutation.mutateAsync({ id: goal._id, dto });
        toast.success("Goal updated.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success("Goal created.");
      }
      onClose();
    } catch {
      toast.error("Failed to save goal. Please try again.");
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const categoryOptions = GOAL_CATEGORIES.map((c) => ({
    value: c,
    label: c.charAt(0).toUpperCase() + c.slice(1),
  }));
  const statusOptions = GOAL_STATUSES.map((s) => ({
    value: s,
    label: s.charAt(0).toUpperCase() + s.slice(1),
  }));
  const priorityOptions = GOAL_PRIORITIES.map((p) => ({
    value: p,
    label: p.charAt(0).toUpperCase() + p.slice(1),
  }));

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Goal" : "Add Goal"}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Add Goal"}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Goal Name"
          placeholder="e.g. House Down Payment"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          required
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Target Amount (CAD)"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={form.targetAmount || ""}
            onChange={(e) => setForm((f) => ({ ...f, targetAmount: parseFloat(e.target.value) || 0 }))}
            required
          />
          <Input
            label="Saved Amount (CAD)"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={form.savedAmount || ""}
            onChange={(e) => setForm((f) => ({ ...f, savedAmount: parseFloat(e.target.value) || 0 }))}
          />
        </div>

        <Input
          label="Target Date (optional)"
          type="date"
          value={form.targetDate ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))}
        />

        <div className="grid grid-cols-3 gap-3">
          <Select
            label="Priority"
            options={priorityOptions}
            value={form.priority}
            onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as GoalPriority }))}
          />
          <Select
            label="Category"
            options={categoryOptions}
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as GoalCategory }))}
          />
          <Select
            label="Status"
            options={statusOptions}
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as GoalStatus }))}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700">Emoji</label>
          <EmojiPicker
            value={form.emoji}
            onChange={(emoji) => setForm((f) => ({ ...f, emoji }))}
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Color</label>
            <input
              type="color"
              value={form.color}
              onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
              className="h-9 w-16 rounded-lg border border-slate-300 cursor-pointer p-0.5"
            />
          </div>
          <div
            className="flex-1 h-9 rounded-lg border border-slate-200 mt-6"
            style={{ backgroundColor: `${form.color}22`, borderColor: `${form.color}44` }}
          />
        </div>

        <Input
          label="Notes (optional)"
          placeholder="Any notes about this goal"
          value={form.notes ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </form>
    </Modal>
  );
}
