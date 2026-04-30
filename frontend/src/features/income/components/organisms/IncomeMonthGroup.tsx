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
  allIncome: Income[];
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
  onCopy: (income: Income, newDate: string) => void;
}

function MiniSparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const w = 48;
  const h = 18;
  const barW = 6;
  const gap = 2;
  return (
    <svg width={w} height={h} className="opacity-50" aria-hidden="true">
      {values.map((v, i) => {
        const barH = Math.max(2, (v / max) * h);
        return (
          <rect
            key={i}
            x={i * (barW + gap)}
            y={h - barH}
            width={barW}
            height={barH}
            rx={1}
            fill="#10b981"
          />
        );
      })}
    </svg>
  );
}

function MonthSection({
  group,
  defaultOpen,
  allIncome,
  onEdit,
  onDelete,
  onCopy,
}: {
  group: MonthGroup;
  defaultOpen: boolean;
  allIncome: Income[];
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
  onCopy: (income: Income, newDate: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const sparkValues = useMemo(() => {
    // last 6 months ending at group.month
    const months: string[] = [];
    let cur = group.month;
    for (let i = 0; i < 6; i++) {
      months.unshift(cur);
      const [y, m] = cur.split("-").map(Number);
      const d = new Date(y, m - 2, 1);
      cur = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
    return months.map((mo) =>
      allIncome.filter((i) => i.month === mo).reduce((s, i) => s + i.amount, 0)
    );
  }, [group.month, allIncome]);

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
        <div className="flex items-center gap-3">
          <MiniSparkline values={sparkValues} />
          <span className="text-sm font-semibold text-emerald-600">{formatCAD(group.total)}</span>
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-100">
          <IncomeTable
            income={group.items}
            onEdit={onEdit}
            onDelete={onDelete}
            onCopy={onCopy}
          />
        </div>
      )}
    </div>
  );
}

export function IncomeMonthGroup({
  income,
  allIncome,
  onEdit,
  onDelete,
  onCopy,
}: IncomeMonthGroupProps) {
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
          allIncome={allIncome}
          onEdit={onEdit}
          onDelete={onDelete}
          onCopy={onCopy}
        />
      ))}
    </div>
  );
}
