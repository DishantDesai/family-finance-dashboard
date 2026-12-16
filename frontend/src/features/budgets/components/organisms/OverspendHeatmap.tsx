import { motion } from "framer-motion";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD } from "@/lib/helpers/currency";
import { monthShortLabel } from "@/lib/helpers/dates";
import type { OverspendResponse, HeatmapCell } from "../../types/budget.types";

interface OverspendHeatmapProps {
  data: OverspendResponse | undefined;
  isLoading: boolean;
}

function cellTone(cell: HeatmapCell): {
  bg: string;
  ring: string;
  textTone: string;
} {
  // No budget set → neutral
  if (cell.limit <= 0) {
    return {
      bg: "bg-slate-100",
      ring: "ring-slate-200",
      textTone: "text-slate-500",
    };
  }
  if (cell.actual === 0) {
    return {
      bg: "bg-slate-50",
      ring: "ring-slate-200",
      textTone: "text-slate-400",
    };
  }

  const pct = cell.actual / cell.limit;
  if (pct > 1)
    return {
      bg: "bg-rose-500/85",
      ring: "ring-rose-400/50",
      textTone: "text-white",
    };
  if (pct >= 0.85)
    return {
      bg: "bg-amber-400/85",
      ring: "ring-amber-300/50",
      textTone: "text-amber-950",
    };
  return {
    bg: "bg-emerald-400/80",
    ring: "ring-emerald-300/50",
    textTone: "text-emerald-950",
  };
}

/**
 * 12-month × categories grid heatmap. Months across the top, categories down.
 * Cells show colour by utilization; hover surfaces a tooltip with ₹ details.
 */
export function OverspendHeatmap({ data, isLoading }: OverspendHeatmapProps) {
  if (isLoading) return <Skeleton className="h-72 rounded-2xl" />;

  if (!data || data.categories.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <EmptyState
          title="Heatmap will populate as you spend"
          description="Once you have expenses across multiple months, you'll see a colour grid here highlighting overspend."
          icon="🗓️"
        />
      </div>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-labelledby="heatmap-title"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3
            id="heatmap-title"
            className="text-base font-semibold text-slate-800"
          >
            Overspend heatmap
          </h3>
          <p className="text-xs text-slate-500">
            {data.months.length} months × {data.categories.length} categories
          </p>
        </div>
        <Legend />
      </header>

      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-transparent text-left text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Category
              </th>
              {data.months.map((m) => (
                <th
                  key={m}
                  scope="col"
                  className="text-center text-[10px] font-medium uppercase tracking-wider text-slate-400"
                >
                  {monthShortLabel(m)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.categories.map((c, rowIdx) => (
              <tr key={c.categoryId}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 max-w-[10rem] truncate bg-white pr-3 text-left text-xs font-medium text-slate-700"
                >
                  <span className="mr-1.5" aria-hidden>
                    {c.emoji}
                  </span>
                  {c.name}
                  {c.period === "yearly" && (
                    <span className="ml-1 text-[10px] font-normal text-indigo-500">yearly</span>
                  )}
                </th>
                {c.data.map((cell, colIdx) => {
                  const tone = cellTone(cell);
                  const monthLbl = monthShortLabel(cell.month);
                  const limitLabel =
                    cell.limit > 0
                      ? c.period === "yearly"
                        ? `year so far, yearly limit ${formatCAD(cell.limit)}`
                        : `limit ${formatCAD(cell.limit)}`
                      : "no limit set";
                  const tooltip = `${c.name} · ${monthLbl}\n${formatCAD(
                    cell.actual
                  )} (${limitLabel})${cell.isOver ? " · over" : ""}`;
                  return (
                    <td key={cell.month} className="p-0">
                      <motion.div
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          delay: (rowIdx * data.months.length + colIdx) * 0.008,
                          duration: 0.25,
                        }}
                        className={[
                          "group relative aspect-square w-full min-w-[36px] cursor-default rounded-md ring-1 ring-inset transition-transform hover:scale-110",
                          tone.bg,
                          tone.ring,
                        ].join(" ")}
                        title={tooltip}
                        aria-label={tooltip.replace("\n", " — ")}
                        role="img"
                      >
                        {cell.isOver && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white"
                          >
                            !
                          </span>
                        )}
                        <span
                          className={`pointer-events-none absolute -top-1 left-1/2 z-20 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white shadow-lg group-hover:block`}
                        >
                          {formatCAD(cell.actual)}
                          {cell.limit > 0 && (
                            <span className="opacity-70"> / {formatCAD(cell.limit)}</span>
                          )}
                        </span>
                      </motion.div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}

function Legend() {
  const items = [
    { label: "No data", className: "bg-slate-100 ring-slate-200" },
    { label: "Under", className: "bg-emerald-400/80 ring-emerald-300/50" },
    { label: "Near", className: "bg-amber-400/85 ring-amber-300/50" },
    { label: "Over", className: "bg-rose-500/85 ring-rose-400/50" },
  ];
  return (
    <div className="flex items-center gap-3 text-[11px] text-slate-500">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span
            className={`inline-block h-3 w-3 rounded-sm ring-1 ring-inset ${i.className}`}
            aria-hidden
          />
          {i.label}
        </span>
      ))}
    </div>
  );
}
