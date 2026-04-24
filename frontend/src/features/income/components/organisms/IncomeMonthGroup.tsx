import { useState, useMemo } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { IncomeTable } from "./IncomeTable";
import type { Income } from "../../types/income.types";

interface MonthGroup {
  month: string;
  label: string;
  total: number;
  items: Income[];
}

interface IncomeMonthGroupProps {
  income: Income[];
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
}

function MonthSection({
  group,
  defaultOpen,
  onEdit,
  onDelete,
}: {
  group: MonthGroup;
  defaultOpen: boolean;
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          {open ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )}
          <span className="font-semibold text-slate-700 text-sm">{group.label}</span>
          <span className="text-xs text-slate-400 font-normal">
            {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
          </span>
        </div>
        <span className="text-sm font-semibold text-emerald-600">{formatCAD(group.total)}</span>
      </button>

      {open && (
        <div className="border-t border-slate-100">
          <IncomeTable income={group.items} onEdit={onEdit} onDelete={onDelete} />
        </div>
      )}
    </div>
  );
}

export function IncomeMonthGroup({ income, onEdit, onDelete }: IncomeMonthGroupProps) {
  const groups = useMemo<MonthGroup[]>(() => {
    const byMonth: Record<string, Income[]> = {};
    for (const item of income) {
      if (!byMonth[item.month]) byMonth[item.month] = [];
      byMonth[item.month].push(item);
    }

    return Object.entries(byMonth)
      .sort(([a], [b]) => b.localeCompare(a)) // newest first
      .map(([month, items]) => ({
        month,
        label: new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-CA", {
          month: "long",
          year: "numeric",
        }),
        total: items.reduce((s, i) => s + i.amount, 0),
        items,
      }));
  }, [income]);

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group, idx) => (
        <MonthSection
          key={group.month}
          group={group}
          defaultOpen={idx === 0}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
