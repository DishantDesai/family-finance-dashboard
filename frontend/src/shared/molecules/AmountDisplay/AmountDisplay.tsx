import { formatCAD } from "@/lib/helpers/currency";

interface AmountDisplayProps {
  amount: number;
  showSign?: boolean;
  className?: string;
}

export function AmountDisplay({ amount, showSign = false, className = "" }: AmountDisplayProps) {
  const isPositive = amount >= 0;
  const colorClass = showSign
    ? isPositive
      ? "text-emerald-600"
      : "text-rose-600"
    : "text-slate-900";

  return (
    <span className={`font-semibold tabular-nums ${colorClass} ${className}`}>
      {showSign && isPositive ? "+" : ""}
      {formatCAD(amount)}
    </span>
  );
}
