import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  ResponsiveContainer,
} from "recharts";
import type { TrendData, GoalSummaryItem } from "../../types/dashboard.types";

interface NetWorthTimelineCardProps {
  trend: TrendData;
  goals: GoalSummaryItem[];
}

const shortMonth = (m: string) =>
  new Date(m + "-01").toLocaleDateString("en-CA", { month: "short" });

const fmtCompact = (v: number) => {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
};

const fmtCAD = (v: number) => {
  const sign = v < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(v)).toLocaleString("en-CA")}`;
};

interface ChartRow {
  month: string;
  netWorth: number;
}

interface Milestone {
  month: string;
  value: number;
  name: string;
  emoji: string;
}

interface TooltipItem {
  value?: number;
  payload?: ChartRow;
}

function NetWorthTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value;
  if (value === undefined) return null;
  return (
    <div className="min-w-[160px] rounded-xl border border-slate-200 bg-white/95 p-3 text-sm shadow-lg backdrop-blur">
      <p className="mb-2 font-semibold text-slate-700">{label}</p>
      <div className="flex justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-indigo-500" />
          Net worth
        </span>
        <span className="font-semibold text-slate-800">{fmtCAD(value)}</span>
      </div>
    </div>
  );
}

/**
 * Opt-in dashboard widget — net worth over time with goal-deadline markers.
 * Deliberately not just the existing TrendChartCard's "Net Worth" tab: this
 * one is milestone-annotated and standalone rather than tucked behind a tab
 * switcher, matching the original brainstormed feature.
 *
 * Milestone scope note: there's no historical goal-completion tracking in
 * the backend (only a current progress snapshot), so a marker means "this
 * goal's deadline falls in this month" — not "goal achieved here". Most
 * months will have no markers at all; that's expected, not a bug.
 */
export function NetWorthTimelineCard({ trend, goals }: NetWorthTimelineCardProps) {
  const data = useMemo<ChartRow[]>(
    () => trend.months.map((m, i) => ({ month: shortMonth(m), netWorth: trend.netWorth[i] ?? 0 })),
    [trend],
  );

  const milestones = useMemo<Milestone[]>(() => {
    return goals
      .filter((g) => g.targetDate)
      .map((g) => {
        const monthKey = g.targetDate!.slice(0, 7);
        const idx = trend.months.indexOf(monthKey);
        if (idx === -1) return null;
        return {
          month: shortMonth(trend.months[idx]),
          value: trend.netWorth[idx] ?? 0,
          name: g.name,
          emoji: g.emoji,
        };
      })
      .filter((m): m is Milestone => m !== null);
  }, [goals, trend]);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl">
      <div className="mb-4">
        <p className="text-sm font-semibold text-slate-700">Net Worth Timeline</p>
        <p className="mt-0.5 text-xs text-slate-400">
          {milestones.length > 0
            ? `${milestones.length} goal deadline${milestones.length === 1 ? "" : "s"} in range`
            : "6-month history"}
        </p>
      </div>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="netWorthTimelineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={fmtCompact}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={56}
              domain={["auto", "auto"]}
            />
            <Tooltip content={<NetWorthTooltip />} cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="netWorth"
              stroke="#6366f1"
              strokeWidth={2.5}
              fill="url(#netWorthTimelineFill)"
              dot={false}
              activeDot={{ r: 4, fill: "#6366f1", stroke: "#fff", strokeWidth: 2 }}
            />
            {milestones.map((m) => (
              <ReferenceDot
                key={`${m.month}-${m.name}`}
                x={m.month}
                y={m.value}
                r={6}
                fill="#f59e0b"
                stroke="#fff"
                strokeWidth={2}
                label={{
                  value: `${m.emoji} ${m.name}`,
                  position: "top",
                  fontSize: 10,
                  fill: "#b45309",
                }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
