import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonthKey, getPrevMonth, getNextMonth } from "@/lib/helpers/dates";

interface MonthNavigatorProps {
  selectedMonth: string;
  earliestMonth: string | null;
  onChange: (month: string) => void;
}

export function MonthNavigator({ selectedMonth, earliestMonth, onChange }: MonthNavigatorProps) {
  const currentMonth = currentMonthKey();
  const canGoNext = selectedMonth < currentMonth;
  const canGoPrev = !earliestMonth || selectedMonth > earliestMonth;

  const label = new Date(`${selectedMonth}-01T12:00:00Z`).toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => canGoPrev && onChange(getPrevMonth(selectedMonth))}
        disabled={!canGoPrev}
        className="h-8 w-8 rounded-full flex items-center justify-center border border-slate-200
                   text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-slate-50
                   disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="text-sm font-semibold text-slate-700 min-w-[130px] text-center select-none">
        {label}
      </span>
      <button
        onClick={() => canGoNext && onChange(getNextMonth(selectedMonth))}
        disabled={!canGoNext}
        className="h-8 w-8 rounded-full flex items-center justify-center border border-slate-200
                   text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-slate-50
                   disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
