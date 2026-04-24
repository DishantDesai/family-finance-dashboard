import { recentMonths, monthLabel } from "@/lib/helpers/dates";
import { PERIOD_CHIPS, getAvailableYears } from "@/lib/helpers/periods";
import type { Period, PeriodType } from "@/lib/helpers/periods";

interface PeriodSelectorProps {
  period: Period;
  onChange: (period: Period) => void;
  allMonths?: string[];
}

export function PeriodSelector({
  period,
  onChange,
  allMonths = [],
}: PeriodSelectorProps) {
  const availableYears = getAvailableYears(allMonths);
  const months = recentMonths(24);
  const now = new Date();

  const activeChip = ["3m", "6m", "ytd", "1y", "all"].includes(period.type)
    ? period.type
    : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
        {PERIOD_CHIPS.map((chip) => (
          <button
            key={chip.type}
            onClick={() => onChange({ type: chip.type as PeriodType })}
            className={[
              "px-3 py-1 rounded-md text-xs font-semibold transition-all",
              activeChip === chip.type
                ? "bg-white text-slate-800 shadow-sm"
                : "text-slate-500 hover:text-slate-700",
            ].join(" ")}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <select
        value={period.type === "month" ? (period.month ?? "") : ""}
        onChange={(e) => {
          if (e.target.value)
            onChange({ type: "month", month: e.target.value });
        }}
        className={[
          "rounded-lg border px-2.5 py-1 text-xs font-medium outline-none transition cursor-pointer",
          period.type === "month"
            ? "border-indigo-400 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-200"
            : "border-slate-200 bg-white text-slate-500 hover:border-slate-300",
        ].join(" ")}
      >
        <option value="">Month</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>
      {availableYears.length > 0 && (
        <select
          value={
            period.type === "year" ? (period.year ?? now.getFullYear()) : ""
          }
          onChange={(e) => {
            if (e.target.value)
              onChange({ type: "year", year: Number(e.target.value) });
          }}
          className={[
            "rounded-lg border px-2.5 py-1 text-xs font-medium outline-none transition cursor-pointer",
            period.type === "year"
              ? "border-indigo-400 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-200"
              : "border-slate-200 bg-white text-slate-500 hover:border-slate-300",
          ].join(" ")}
        >
          <option value="">Year</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
