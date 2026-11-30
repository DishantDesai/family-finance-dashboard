import { TrendingUp, TrendingDown } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { useBestMonth } from "../../hooks/useDashboard";

interface BestMonthCompareCardProps {
  month: string;
}

const monthLabel = (m: string) =>
  new Date(m + "-01").toLocaleDateString("en-CA", { month: "long", year: "numeric" });

/**
 * Opt-in widget — this month's cash flow vs. the best month in your entire
 * history (excluding the current month). Framed as a friendly rivalry
 * against your own past, not a comparison to anyone else — matches the
 * "this month vs your best month" framing from the original brainstorm.
 */
export function BestMonthCompareCard({ month }: BestMonthCompareCardProps) {
  const { data, isLoading } = useBestMonth(month);

  if (isLoading || !data) {
    return (
      <div className="card">
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (!data.best || !data.current) {
    return (
      <div className="card">
        <h3 className="page-heading text-base mb-3">Best Month Ever</h3>
        <EmptyState
          title="Not enough history yet"
          description="Once you have a couple of months tracked, this will compare them."
          icon="🏆"
        />
      </div>
    );
  }

  const { current, best } = data;
  const isNewBest = current.cashFlow >= best.cashFlow;
  const delta = current.cashFlow - best.cashFlow;

  return (
    <div className="card">
      <h3 className="page-heading text-base mb-1">Best Month Ever</h3>
      <p className="text-xs text-slate-400 mb-4">This month vs. your all-time best</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
            This month
          </p>
          <p className="text-lg font-bold tabular-nums text-slate-800">
            {formatCAD(current.cashFlow)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-600 mb-1">
            🏆 Best ({monthLabel(best.month)})
          </p>
          <p className="text-lg font-bold tabular-nums text-amber-700">
            {formatCAD(best.cashFlow)}
          </p>
        </div>
      </div>

      <div
        className={[
          "mt-3 flex items-center gap-1.5 text-xs font-semibold rounded-lg px-3 py-2",
          isNewBest ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-500",
        ].join(" ")}
      >
        {isNewBest ? (
          <>
            <TrendingUp className="h-3.5 w-3.5" />
            New personal best! +{formatCAD(delta)} above your previous record.
          </>
        ) : (
          <>
            <TrendingDown className="h-3.5 w-3.5" />
            {formatCAD(Math.abs(delta))} away from matching your best month.
          </>
        )}
      </div>
    </div>
  );
}
