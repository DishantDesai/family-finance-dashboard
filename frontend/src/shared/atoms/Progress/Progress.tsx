interface ProgressProps {
  value: number;
  max?: number;
  color?: "accent" | "success" | "warning" | "danger";
  showLabel?: boolean;
  className?: string;
}

const colorClasses = {
  accent: "bg-indigo-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
};

export function Progress({ value, max = 100, color = "accent", showLabel, className = "" }: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClasses[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-medium text-slate-500 w-9 text-right">
          {Math.round(pct)}%
        </span>
      )}
    </div>
  );
}
