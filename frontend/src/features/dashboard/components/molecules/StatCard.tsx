import { useEffect, type ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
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
  glowColor?: string;
}

function AnimatedValue({
  value,
  format,
}: {
  value: number;
  format: "currency" | "percent" | "number";
}) {
  const raw = useMotionValue(0);
  const spring = useSpring(raw, { stiffness: 60, damping: 18, mass: 0.8 });
  const displayed = useTransform(spring, (v) => {
    if (format === "currency") return formatCAD(v);
    if (format === "percent") return `${v.toFixed(1)}%`;
    return Math.round(v).toLocaleString();
  });

  useEffect(() => {
    raw.set(value);
  }, [value, raw]);

  return <motion.span>{displayed}</motion.span>;
}

export const cardItemVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1 },
};

export function StatCard({
  label,
  value,
  subtitle,
  trend,
  icon,
  format = "currency",
  loading,
  accentColor = "#4f46e5",
  glowColor,
}: StatCardProps) {
  if (loading) {
    return (
      <div className="card flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3.5 w-24 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-3 w-28 rounded-full" />
      </div>
    );
  }

  const glow = glowColor ?? `${accentColor}25`;

  return (
    <motion.div
      variants={cardItemVariants}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="card flex flex-col gap-3 cursor-default"
      whileHover={{
        y: -3,
        boxShadow: `0 8px 32px rgba(0,0,0,0.4), 0 0 20px ${glow}`,
        borderColor: `${accentColor}35`,
        transition: { duration: 0.2 },
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {label}
        </span>
        <motion.span
          className="p-2 rounded-xl flex-shrink-0"
          style={{
            backgroundColor: `${accentColor}15`,
            color: accentColor,
            boxShadow: `0 0 12px ${glow}`,
          }}
          whileHover={{ scale: 1.15, rotate: 5 }}
          transition={{ type: "spring", stiffness: 400, damping: 15 }}
        >
          {icon}
        </motion.span>
      </div>

      {/* Animated count-up value */}
      <p className="text-3xl font-bold tabular-nums tracking-tight" style={{ color: accentColor }}>
        <AnimatedValue value={value} format={format} />
      </p>

      {/* Trend / subtitle */}
      <div className="flex items-center gap-1.5">
        {trend !== undefined && (
          <>
            {trend > 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            ) : trend < 0 ? (
              <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Minus className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span
              className={`text-xs font-medium ${
                trend > 0 ? "text-emerald-400" : trend < 0 ? "text-rose-400" : "text-slate-500"
              }`}
            >
              {Math.abs(trend).toFixed(1)}% vs last month
            </span>
          </>
        )}
        {subtitle && !trend && (
          <span className="text-xs text-slate-600">{subtitle}</span>
        )}
      </div>
    </motion.div>
  );
}
