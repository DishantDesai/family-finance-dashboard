import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BUDGET_PERIODS, type BudgetPeriod } from "../../types/budget.types";

interface BudgetPeriodToggleProps {
  value: BudgetPeriod;
  onChange: (period: BudgetPeriod) => void;
  /** Names the group for screen readers, e.g. "Budget period for Rent". */
  label: string;
}

const LABELS = {
  monthly: "Monthly",
  yearly: "Yearly",
} as const satisfies Record<BudgetPeriod, string>;

const HINTS = {
  monthly: "Starts over every month",
  yearly: "One limit for the calendar year, e.g. a trip",
} as const satisfies Record<BudgetPeriod, string>;

/** Segmented Monthly / Yearly switch with a sliding pill. Arrow keys move between options. */
export function BudgetPeriodToggle({ value, onChange, label }: BudgetPeriodToggleProps) {
  const pillId = useId();
  const reduceMotion = useReducedMotion();

  const move = (group: HTMLElement, direction: 1 | -1) => {
    const i = BUDGET_PERIODS.indexOf(value);
    const nextIndex = (i + direction + BUDGET_PERIODS.length) % BUDGET_PERIODS.length;
    onChange(BUDGET_PERIODS[nextIndex]);
    // Focus follows the selection (radio-group pattern).
    group.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus();
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        role="radiogroup"
        aria-label={label}
        className="relative inline-flex self-start rounded-lg bg-slate-100 p-0.5"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault();
            move(e.currentTarget, 1);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault();
            move(e.currentTarget, -1);
          }
        }}
      >
        {BUDGET_PERIODS.map((period) => {
          const active = period === value;
          return (
            <button
              key={period}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(period)}
              className={[
                "relative z-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                active ? "text-slate-900" : "text-slate-500 hover:text-slate-700",
              ].join(" ")}
            >
              {active && (
                <motion.span
                  layoutId={pillId}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-md bg-white shadow-sm"
                />
              )}
              {LABELS[period]}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">{HINTS[value]}</p>
    </div>
  );
}
