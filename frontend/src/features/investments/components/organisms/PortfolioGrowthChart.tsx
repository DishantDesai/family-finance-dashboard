import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useQueries } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { monthShortLabel } from "@/lib/helpers/dates";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getEntriesByAccount } from "../../api/investments.api";
import type {
  PortfolioAccount,
  PortfolioEntry,
  InvestmentGoal,
} from "../../types/investment.types";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";
type TimeRange = "3M" | "6M" | "1Y" | "All";
type ViewMode = "combined" | "stacked" | "perAccount";

interface Props {
  accounts: PortfolioAccount[];
  ownerFilter: OwnerFilter;
  goals: InvestmentGoal[];
}

const FALLBACK_COLORS = [
  "#6366f1",
  "#ec4899",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#0ea5e9",
  "#f43f5e",
  "#22d3ee",
];

function colorForIndex(i: number): string {
  return FALLBACK_COLORS[i % FALLBACK_COLORS.length];
}

function filterByRange(months: string[], range: TimeRange): string[] {
  if (range === "All" || months.length === 0) return months;
  const lookback = range === "3M" ? 3 : range === "6M" ? 6 : 12;
  return months.slice(-lookback);
}

export function PortfolioGrowthChart({ accounts, ownerFilter, goals }: Props) {
  const [range, setRange] = useState<TimeRange>("All");
  const [view, setView] = useState<ViewMode>("combined");

  const queries = useQueries({
    queries: accounts.map((a) => ({
      queryKey: QUERY_KEYS.portfolioEntries(a._id, undefined),
      queryFn: () => getEntriesByAccount(a._id),
      staleTime: 1000 * 60 * 2,
    })),
  });

  const allEntries: Array<{ accountId: string; entries: PortfolioEntry[] }> =
    accounts.map((a, i) => ({
      accountId: a._id,
      entries: (queries[i]?.data ?? []) as PortfolioEntry[],
    }));

  const accountColor = useMemo(() => {
    const map: Record<string, string> = {};
    accounts.forEach((a, i) => {
      map[a._id] = colorForIndex(i);
    });
    return map;
  }, [accounts]);

  const accountLabel = useMemo(() => {
    const map: Record<string, string> = {};
    accounts.forEach((a) => {
      map[a._id] = a.name;
    });
    return map;
  }, [accounts]);

  const { chartData, months } = useMemo(() => {
    // Gather all distinct months that have a balance snapshot for any account.
    const monthSet = new Set<string>();
    for (const { entries } of allEntries) {
      for (const e of entries) {
        if (e.type === "balance_snapshot") monthSet.add(e.month);
      }
    }
    const allMonths = Array.from(monthSet).sort();
    const visibleMonths = filterByRange(allMonths, range);

    // For each account, keep the latest snapshot value per month (carry-forward).
    const lastBalance: Record<string, number> = {};
    const snapshotByAccountMonth: Record<string, Record<string, number>> = {};
    for (const { accountId, entries } of allEntries) {
      snapshotByAccountMonth[accountId] = {};
      // Iterate in date order (entries may not be sorted) and keep latest per month.
      const sorted = [...entries]
        .filter((e) => e.type === "balance_snapshot")
        .sort(
          (a, b) =>
            new Date(a.date).getTime() - new Date(b.date).getTime()
        );
      for (const e of sorted) {
        snapshotByAccountMonth[accountId][e.month] = e.amount;
      }
    }

    const data: Array<Record<string, number | string>> = [];

    for (const month of allMonths) {
      for (const a of accounts) {
        const snapshot = snapshotByAccountMonth[a._id]?.[month];
        if (snapshot !== undefined) {
          lastBalance[a._id] = snapshot;
        }
      }

      if (!visibleMonths.includes(month)) continue;

      const row: Record<string, number | string> = { month };
      let total = 0;
      for (const a of accounts) {
        const v = lastBalance[a._id] ?? 0;
        row[a._id] = v;
        total += v;
      }
      row.Total = total;
      data.push(row);
    }

    return { chartData: data, months: visibleMonths };
  }, [allEntries, accounts, range]);

  const goalLines = useMemo(() => {
    if (view !== "combined" || ownerFilter === "Jhanvi") return [];
    const subtypes = new Set<string>(
      accounts
        .map((a) => a.accountSubtype as string | undefined)
        .filter((s): s is string => Boolean(s))
    );
    return goals
      .filter((g) => subtypes.has(g.accountType))
      .map((g) => ({
        accountType: g.accountType,
        targetAmount: g.targetAmount,
      }));
  }, [goals, view, ownerFilter, accounts]);

  const isLoading = queries.some((q) => q.isLoading);

  if (accounts.length === 0) {
    return null;
  }

  if (!isLoading && chartData.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white/70 backdrop-blur-xl p-8">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
            <TrendingUp className="h-6 w-6 text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-700">
            No portfolio history yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Add a balance snapshot to see growth over time.
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-slate-200/80 bg-white/70 backdrop-blur-xl p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)]"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-800">
          Portfolio Growth
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={range}
            onChange={setRange}
            options={[
              { value: "3M", label: "3M" },
              { value: "6M", label: "6M" },
              { value: "1Y", label: "1Y" },
              { value: "All", label: "All" },
            ]}
          />
          <Tabs
            value={view}
            onChange={setView}
            options={[
              { value: "combined", label: "Combined" },
              { value: "stacked", label: "Stacked" },
              { value: "perAccount", label: "Per Account" },
            ]}
          />
        </div>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        {view === "perAccount" ? (
          <LineChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="month"
              tickFormatter={monthShortLabel}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCADCompact(Number(v))}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={70}
            />
            <Tooltip
              content={
                <ChartTooltip
                  accountLabel={accountLabel}
                />
              }
            />
            <Legend
              wrapperStyle={{ fontSize: 11 }}
              formatter={(v) => accountLabel[v as string] ?? String(v)}
            />
            {accounts.map((a) => (
              <Line
                key={a._id}
                type="monotone"
                dataKey={a._id}
                stroke={accountColor[a._id]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            ))}
          </LineChart>
        ) : (
          <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <defs>
              {view === "combined" ? (
                <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              ) : (
                accounts.map((a) => (
                  <linearGradient
                    key={a._id}
                    id={`grad-${a._id}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor={accountColor[a._id]} stopOpacity={0.5} />
                    <stop offset="95%" stopColor={accountColor[a._id]} stopOpacity={0} />
                  </linearGradient>
                ))
              )}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="month"
              tickFormatter={monthShortLabel}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCADCompact(Number(v))}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={70}
            />
            <Tooltip
              content={
                <ChartTooltip
                  accountLabel={accountLabel}
                />
              }
            />
            {view === "stacked" && (
              <Legend
                wrapperStyle={{ fontSize: 11 }}
                formatter={(v) => accountLabel[v as string] ?? String(v)}
              />
            )}

            {view === "combined" &&
              goalLines.map((g) => (
                <ReferenceLine
                  key={g.accountType}
                  y={g.targetAmount}
                  stroke="#f97316"
                  strokeDasharray="4 4"
                  label={{
                    value: `${g.accountType} Goal`,
                    fill: "#f97316",
                    fontSize: 10,
                    position: "right",
                  }}
                />
              ))}

            {view === "combined" ? (
              <Area
                type="monotone"
                dataKey="Total"
                stroke="#10b981"
                strokeWidth={2.5}
                fill="url(#totalGradient)"
              />
            ) : (
              accounts.map((a) => (
                <Area
                  key={a._id}
                  type="monotone"
                  dataKey={a._id}
                  stackId="1"
                  stroke={accountColor[a._id]}
                  strokeWidth={1.5}
                  fill={`url(#grad-${a._id})`}
                />
              ))
            )}
          </AreaChart>
        )}
      </ResponsiveContainer>

      <p className="mt-2 text-[11px] text-slate-400">
        {months.length} month{months.length === 1 ? "" : "s"} ·{" "}
        {view === "combined"
          ? "Total"
          : view === "stacked"
          ? "Stacked accounts"
          : "Per account"}
      </p>
    </motion.div>
  );
}

function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200/80 bg-white/80 p-1 shadow-sm">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={[
            "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
            value === opt.value
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100",
          ].join(" ")}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

interface RechartsTooltipPayloadItem {
  name?: string;
  dataKey?: string;
  value?: number;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
  accountLabel,
}: {
  active?: boolean;
  payload?: RechartsTooltipPayloadItem[];
  label?: string;
  accountLabel: Record<string, string>;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <p className="mb-1 font-semibold text-slate-700">
        {label ? monthShortLabel(label) : ""}
      </p>
      {payload.map((p, i) => {
        const key = String(p.dataKey ?? p.name ?? "");
        const labelText =
          key === "Total" ? "Total" : accountLabel[key] ?? key;
        return (
          <div key={i} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            <span className="text-slate-500">{labelText}:</span>
            <span className="font-medium text-slate-800 tabular-nums">
              {formatCAD(Number(p.value ?? 0))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
