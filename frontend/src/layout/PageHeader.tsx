import { type ReactNode } from "react";
import { MonthPicker } from "@/shared/molecules/MonthPicker/MonthPicker";
import { useAppDispatch, useAppSelector } from "@/store";
import { setSelectedMonth } from "@/store/slices/uiSlice";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  showMonthPicker?: boolean;
}

export function PageHeader({ title, subtitle, actions, showMonthPicker = true }: PageHeaderProps) {
  const dispatch = useAppDispatch();
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);

  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="page-heading">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        {showMonthPicker && (
          <MonthPicker
            value={selectedMonth}
            onChange={(m) => dispatch(setSelectedMonth(m))}
          />
        )}
        {actions}
      </div>
    </div>
  );
}
