import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { useCountUp } from "../../hooks/useCountUp";

type PillFormat = "currency" | "percent";

interface StatPillProps {
  label: string;
  value: number;
  format: PillFormat;
  /** Delta vs previous period. Positive = up. Omit to hide the delta chip. */
  delta?: number;
  /** Unit label for the delta chip (e.g. "pp" for percentage points). */
  deltaUnit?: string;
  /** For metrics where "up" is bad (e.g. budget adherence over 100%). */
  invertDelta?: boolean;
  context?: string;
  accent?: string;
  index?: number;
  loading?: boolean;
  /** Override the value color entirely (e.g. budget adherence >100 = red). */
  valueColor?: string;
}

function formatValue(value: number, format: PillFormat): string {
  return format === "currency" ? formatCAD(value) : `${value.toFixed(1)}%`;
}

export function StatPill({
  label,
  value,
  format,
  delta,
  deltaUnit,
  invertDelta = false,
  context,
  accent = "#6366f1",
  index = 0,
  loading = false,
  valueColor,
}: StatPillProps) {
  const animated = useCountUp(value);
  const hasDelta = delta !== undefined && Number.isFinite(delta);
  const up = (delta ?? 0) >= 0;
  const good = invertDelta ? !up : up;
  const deltaColor = good ? "text-emerald-600" : "text-rose-600";
  const DeltaIcon = up ? ArrowUpRight : ArrowDownRight;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: "easeOut" }}
      className="group relative overflow-hidden rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-md"
    >
      {/* accent glow */}
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-30"
        style={{ backgroundColor: accent }}
      />
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      {loading ? (
        <div className="mt-2 h-7 w-24 animate-pulse rounded bg-slate-200" />
      ) : (
        <p
          className="mt-1 text-2xl font-bold tracking-tight tabular-nums"
          style={{ color: valueColor ?? "#0f172a" }}
        >
          {formatValue(animated, format)}
        </p>
      )}
      <div className="mt-1.5 flex items-center gap-1.5">
        {hasDelta && !loading && (
          <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${deltaColor}`}>
            <DeltaIcon className="h-3 w-3" />
            {format === "currency"
              ? formatCAD(Math.abs(delta ?? 0))
              : `${Math.abs(delta ?? 0).toFixed(1)}${deltaUnit ?? "%"}`}
          </span>
        )}
        {context && <span className="text-[11px] text-slate-400">{context}</span>}
      </div>
    </motion.div>
  );
}
