import { type ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";

interface StatCardProps {
  label: string;
  value: number;
  subtitle?: string;
  trend?: number;
  icon: ReactNode;
  format?: "currency" | "percent" | "number";
  loading?: boolean;
  accentColor?: string;
}

export function StatCard({
  label,
  value,
  subtitle,
  trend,
  icon,
  format = "currency",
  loading,
  accentColor = "#4f46e5",
}: StatCardProps) {
  if (loading) {
    return (
      <div className="card flex flex-col gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
    );
  }

  const formatted =
    format === "currency"
      ? formatCAD(value)
      : format === "percent"
      ? `${value.toFixed(1)}%`
      : value.toLocaleString();

  return (
    <div className="card flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500 font-medium">{label}</span>
        <span
          className="p-2 rounded-lg"
          style={{ backgroundColor: `${accentColor}18`, color: accentColor }}
        >
          {icon}
        </span>
      </div>
      <p className="text-2xl font-bold text-slate-900 tabular-nums">{formatted}</p>
      <div className="flex items-center gap-1.5">
        {trend !== undefined && (
          <>
            {trend > 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            ) : trend < 0 ? (
              <TrendingDown className="h-3.5 w-3.5 text-rose-500" />
            ) : (
              <Minus className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span
              className={`text-xs font-medium ${
                trend > 0 ? "text-emerald-600" : trend < 0 ? "text-rose-600" : "text-slate-500"
              }`}
            >
              {Math.abs(trend).toFixed(1)}% vs last month
            </span>
          </>
        )}
        {subtitle && !trend && (
          <span className="text-xs text-slate-400">{subtitle}</span>
        )}
      </div>
    </div>
  );
}
