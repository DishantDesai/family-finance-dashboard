import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useQueries } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Pencil,
  Plus,
  Repeat,
  Gift,
  Target as TargetIcon,
  PiggyBank,
  Trash2,
  List,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getEntriesByAccount } from "../../api/investments.api";
import {
  computeGoalProjection,
  remainingRoom,
} from "../../utils/projections";
import {
  useContributionRoomMutations,
  useInvestmentGoalMutations,
} from "../../hooks/useInvestments";
import { PortfolioGrowthChart } from "./PortfolioGrowthChart";
import { ENTRY_TYPE_LABELS } from "./PortfolioEntryForm";
import type {
  PortfolioAccount,
  PortfolioEntry,
  PortfolioSummary,
  InvestmentGoal,
  ContributionRoom,
  RecurringConfig,
  RegisteredSubtype,
} from "../../types/investment.types";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";

interface Props {
  accounts: PortfolioAccount[];
  summary: PortfolioSummary | undefined;
  goals: InvestmentGoal[];
  rooms: ContributionRoom[];
  recurringConfigs: RecurringConfig[];
  ownerFilter: OwnerFilter;
  selectedMonth: string;
  onAddEntry: (accountId: string) => void;
  onEditAccount: (account: PortfolioAccount) => void;
  onDeleteAccount: (account: PortfolioAccount) => void;
  onViewEntries: (account: PortfolioAccount) => void;
  onAddAccount: () => void;
}

const SUBTYPE_EMOJI: Record<RegisteredSubtype, string> = {
  TFSA: "💰",
  RRSP: "💼",
  FHSA: "🏠",
};

export function RegisteredAccountsSection({
  accounts,
  summary,
  goals,
  rooms,
  recurringConfigs,
  ownerFilter,
  selectedMonth,
  onAddEntry,
  onEditAccount,
  onDeleteAccount,
  onViewEntries,
  onAddAccount,
}: Props) {
  const currentYear = new Date().getFullYear();

  const registered = useMemo(
    () =>
      accounts
        .filter((a) => a.type === "registered" && a.isActive)
        .filter((a) =>
          ownerFilter === "Family" ? true : a.owner === ownerFilter
        ),
    [accounts, ownerFilter]
  );

  if (registered.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-8 text-center">
        <PiggyBank className="mx-auto h-10 w-10 text-slate-300" />
        <h3 className="mt-3 text-base font-semibold text-slate-700">
          No registered accounts
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Add a TFSA, RRSP, or FHSA to start tracking contributions.
        </p>
        <div className="mt-4">
          <Button onClick={onAddAccount}>
            <Plus className="h-4 w-4" />
            Add Registered Account
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <motion.div
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.06 } },
        }}
      >
        {registered.map((account) => {
          const summaryItem = summary?.accounts.find(
            (s) => s.account._id === account._id
          );
          const room = account.accountSubtype
            ? rooms.find(
                (r) =>
                  r.accountType === account.accountSubtype &&
                  r.year === currentYear
              )
            : undefined;
          const goal = account.accountSubtype
            ? goals.find((g) => g.accountType === account.accountSubtype)
            : undefined;
          const recurrings = recurringConfigs.filter(
            (r) => r.accountId === account._id && r.isActive
          );

          return (
            <motion.div
              key={account._id}
              variants={{
                hidden: { opacity: 0, y: 18 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { type: "spring", damping: 22, stiffness: 220 },
                },
              }}
            >
              <RegisteredAccountCard
                account={account}
                summaryItem={summaryItem}
                room={room}
                goal={goal}
                recurrings={recurrings}
                selectedMonth={selectedMonth}
                onAddEntry={() => onAddEntry(account._id)}
                onEditAccount={() => onEditAccount(account)}
                onDeleteAccount={() => onDeleteAccount(account)}
                onViewEntries={() => onViewEntries(account)}
              />
            </motion.div>
          );
        })}
      </motion.div>

      <PortfolioGrowthChart
        accounts={registered}
        ownerFilter={ownerFilter}
        goals={goals}
      />

      <ContributionAnalysis
        accounts={registered}
        ownerFilter={ownerFilter}
      />

      {(ownerFilter === "Family" || ownerFilter === "Dishant") && (
        <GoalsBlock
          goals={goals}
          selectedMonth={selectedMonth}
        />
      )}

      <ContributionRoomTracker
        rooms={rooms}
        accounts={registered}
        summary={summary}
        year={currentYear}
      />
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────────────────

function RegisteredAccountCard({
  account,
  summaryItem,
  room,
  goal,
  recurrings,
  selectedMonth,
  onAddEntry,
  onEditAccount,
  onDeleteAccount,
  onViewEntries,
}: {
  account: PortfolioAccount;
  summaryItem:
    | NonNullable<PortfolioSummary["accounts"]>[number]
    | undefined;
  room: ContributionRoom | undefined;
  goal: InvestmentGoal | undefined;
  recurrings: RecurringConfig[];
  selectedMonth: string;
  onAddEntry: () => void;
  onEditAccount: () => void;
  onDeleteAccount: () => void;
  onViewEntries: () => void;
}) {
  const balance = summaryItem?.latestBalance ?? 0;
  const monthContrib = summaryItem?.monthContributions ?? 0;
  const monthEmployer = summaryItem?.monthEmployerMatch ?? 0;
  const ytd = summaryItem?.ytdContributions ?? 0;

  const ownerBadge =
    account.owner === "Dishant"
      ? "bg-indigo-100 text-indigo-700"
      : "bg-rose-100 text-rose-700";

  const emoji = account.accountSubtype
    ? SUBTYPE_EMOJI[account.accountSubtype]
    : "💼";

  // Contribution room
  const usedPct =
    room && room.cumulativeRoom > 0
      ? Math.min(100, Math.round((ytd / room.cumulativeRoom) * 100))
      : 0;
  const roomColor =
    usedPct < 50
      ? "bg-emerald-500"
      : usedPct < 80
      ? "bg-amber-500"
      : "bg-rose-500";

  // Goal ring
  const goalPct = goal
    ? Math.max(0, Math.min(100, (balance / goal.targetAmount) * 100))
    : 0;
  const proj = goal
    ? computeGoalProjection({
        currentBalance: balance,
        avgMonthlyContribution: monthContrib,
        targetAmount: goal.targetAmount,
        targetDate: goal.targetDate.slice(0, 7),
        currentMonth: selectedMonth,
      })
    : null;
  const goalRingColor = proj?.isOnTrack ? "#10b981" : "#f59e0b";

  return (
    <div className="group relative flex h-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.10)] backdrop-blur-xl transition-all hover:shadow-[0_8px_40px_-8px_rgba(99,102,241,0.25)]">
      {goal && (
        <div className="absolute right-4 top-4">
          <GoalRing pct={goalPct} color={goalRingColor} />
        </div>
      )}

      <div className="flex items-start justify-between pr-12">
        <div className="flex items-start gap-3">
          <span className="text-2xl">{emoji}</span>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              {account.name}
            </h3>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ownerBadge}`}
              >
                {account.owner}
              </span>
              {account.institution && (
                <span className="text-[10px] text-slate-400">
                  {account.institution}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="absolute right-2 top-2 flex items-center gap-0.5 opacity-0 transition-all group-hover:opacity-100">
          <button
            onClick={onEditAccount}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Edit account"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDeleteAccount}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-500"
            aria-label="Delete account"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-3xl font-bold tabular-nums text-slate-900"
      >
        {formatCAD(balance)}
      </motion.div>

      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between text-slate-500">
          <span>This month</span>
          <span
            className={
              monthContrib > 0
                ? "font-semibold text-emerald-600 tabular-nums"
                : "font-medium text-slate-400 tabular-nums"
            }
          >
            {monthContrib > 0 ? "+" : ""}
            {formatCAD(monthContrib)}
          </span>
        </div>
        {account.accountSubtype === "RRSP" && monthEmployer > 0 && (
          <div className="flex items-center justify-between text-emerald-600">
            <span className="flex items-center gap-1">
              <Gift className="h-3 w-3" />
              Employer matched
            </span>
            <span className="font-semibold tabular-nums">
              +{formatCAD(monthEmployer)}
            </span>
          </div>
        )}
      </div>

      {room && (
        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${usedPct}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className={`h-full ${roomColor}`}
            />
          </div>
          <p className="text-[10px] text-slate-500 tabular-nums">
            {formatCAD(ytd)} of {formatCAD(room.cumulativeRoom)} used ·{" "}
            <span className="font-semibold text-slate-700">
              {formatCAD(remainingRoom(room.cumulativeRoom, ytd))}
            </span>{" "}
            remaining
          </p>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {recurrings.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {recurrings.map((r) => (
              <span
                key={r._id}
                className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700"
                title={`${ENTRY_TYPE_LABELS[r.entryType]} · ${formatCAD(
                  r.amount
                )} every ${r.frequency}${r.notes ? ` · ${r.notes}` : ""}`}
              >
                <Repeat className="h-3 w-3" />
                {formatCAD(r.amount)}/{r.frequency}
                {r.notes && (
                  <span className="max-w-[8rem] truncate font-normal text-violet-600">
                    · {r.notes}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={onViewEntries}>
            <List className="h-3.5 w-3.5" />
            Entries
          </Button>
          <Button size="sm" variant="ghost" onClick={onAddEntry}>
            <Plus className="h-3.5 w-3.5" />
            Add Entry
          </Button>
        </div>
      </div>
    </div>
  );
}

function GoalRing({ pct, color }: { pct: number; color: string }) {
  const size = 44;
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(1, pct / 100)));

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#e2e8f0"
          strokeWidth={stroke}
          fill="none"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="absolute text-[9px] font-bold tabular-nums text-slate-700">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

// ─── Contribution Analysis ────────────────────────────────────────────────

function ContributionAnalysis({
  accounts,
  ownerFilter,
}: {
  accounts: PortfolioAccount[];
  ownerFilter: OwnerFilter;
}) {
  const queries = useQueries({
    queries: accounts.map((a) => ({
      queryKey: QUERY_KEYS.portfolioEntries(a._id, undefined),
      queryFn: () => getEntriesByAccount(a._id),
      staleTime: 1000 * 60 * 2,
    })),
  });

  const entries: PortfolioEntry[] = useMemo(
    () => queries.flatMap((q) => (q.data ?? []) as PortfolioEntry[]),
    [queries]
  );

  const now = new Date();
  const thisYear = now.getFullYear();
  const lastYear = thisYear - 1;

  const yearlyData = useMemo(() => {
    // group contribution entries by month for this year vs last year
    const data: Array<{
      month: string;
      thisYear: number;
      lastYear: number;
    }> = Array.from({ length: 12 }, (_, i) => ({
      month: `${i + 1}`.padStart(2, "0"),
      thisYear: 0,
      lastYear: 0,
    }));
    for (const e of entries) {
      if (e.type !== "contribution") continue;
      const d = new Date(e.date);
      const m = d.getMonth();
      const y = d.getFullYear();
      if (y === thisYear) data[m].thisYear += e.amount;
      else if (y === lastYear) data[m].lastYear += e.amount;
    }
    return data;
  }, [entries, thisYear, lastYear]);

  const rrspBreakdown = useMemo(() => {
    if (ownerFilter === "Jhanvi") return null;
    const rrspAccountIds = new Set(
      accounts
        .filter((a) => a.accountSubtype === "RRSP")
        .map((a) => a._id)
    );
    if (rrspAccountIds.size === 0) return null;
    let payroll = 0;
    let employer = 0;
    let bonus = 0;
    for (const e of entries) {
      if (!rrspAccountIds.has(e.accountId)) continue;
      const d = new Date(e.date);
      if (d.getFullYear() !== thisYear) continue;
      if (e.type === "contribution") payroll += e.amount;
      else if (e.type === "employer_match") employer += e.amount;
      else if (e.type === "bonus_contribution") bonus += e.amount;
    }
    return { payroll, employer, bonus };
  }, [accounts, entries, ownerFilter, thisYear]);

  const showRrsp = rrspBreakdown && (rrspBreakdown.payroll + rrspBreakdown.employer + rrspBreakdown.bonus) > 0;

  return (
    <div className={`grid gap-5 ${showRrsp ? "lg:grid-cols-2" : "grid-cols-1"}`}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl"
      >
        <h3 className="text-sm font-semibold text-slate-800">
          Contributions · {thisYear} vs {lastYear}
        </h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={yearlyData}
            margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
            barCategoryGap="30%"
            barGap={4}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="month"
              tickFormatter={(m) =>
                new Date(2000, Number(m) - 1).toLocaleDateString("en-CA", {
                  month: "short",
                })
              }
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCADCompact(Number(v))}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg">
                    <p className="mb-1 font-semibold text-slate-700">
                      {new Date(2000, Number(label) - 1).toLocaleDateString(
                        "en-CA",
                        { month: "long" }
                      )}
                    </p>
                    {payload.map((p, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="text-slate-500">{p.name}:</span>
                        <span className="font-semibold tabular-nums text-slate-800">
                          {formatCAD(Number(p.value ?? 0))}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              }}
              cursor={{ fill: "rgba(148,163,184,0.08)" }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="lastYear" name={`${lastYear}`} fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={20} />
            <Bar dataKey="thisYear" name={`${thisYear}`} fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {showRrsp && rrspBreakdown && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl"
        >
          <h3 className="text-sm font-semibold text-slate-800">
            RRSP Composition · {thisYear}
          </h3>
          <div className="flex items-center gap-4">
            <ResponsiveContainer width="50%" height={200}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Payroll", value: rrspBreakdown.payroll, color: "#6366f1" },
                    { name: "Employer", value: rrspBreakdown.employer, color: "#10b981" },
                    { name: "Bonus", value: rrspBreakdown.bonus, color: "#8b5cf6" },
                  ].filter((d) => d.value > 0)}
                  innerRadius={48}
                  outerRadius={72}
                  dataKey="value"
                  strokeWidth={0}
                >
                  {["#6366f1", "#10b981", "#8b5cf6"].map((c, i) => (
                    <Cell key={i} fill={c} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-xs">
              <Legend2 color="#6366f1" label="Payroll" value={rrspBreakdown.payroll} />
              <Legend2 color="#10b981" label="Employer" value={rrspBreakdown.employer} />
              <Legend2 color="#8b5cf6" label="Bonus" value={rrspBreakdown.bonus} />
            </div>
          </div>
          {rrspBreakdown.employer > 0 && (
            <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              🎁 Total employer match: {formatCAD(rrspBreakdown.employer)}
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}

function Legend2({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="w-16 text-slate-500">{label}</span>
      <span className="font-semibold tabular-nums text-slate-800">
        {formatCAD(value)}
      </span>
    </div>
  );
}

// ─── Goals ─────────────────────────────────────────────────────────────────

function GoalsBlock({
  goals,
  selectedMonth,
}: {
  goals: InvestmentGoal[];
  selectedMonth: string;
}) {
  const { upsertMutation, deleteMutation } = useInvestmentGoalMutations();
  const [editing, setEditing] = useState<string | null>(null);

  if (goals.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl">
        <h3 className="text-sm font-semibold text-slate-800">Goals</h3>
        <p className="mt-2 text-xs text-slate-500">
          Add a goal via the Goals page to see projection here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {goals.map((g) => {
        // Goal panel shows targets and projected pace at the aggregate level;
        // per-account balance vs goal is visualized on the account cards.
        const proj = computeGoalProjection({
          currentBalance: 0,
          avgMonthlyContribution: 0,
          targetAmount: g.targetAmount,
          targetDate: g.targetDate.slice(0, 7),
          currentMonth: selectedMonth,
        });
        return (
          <div
            key={g._id}
            className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <TargetIcon className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-semibold text-slate-800">
                  {g.accountType} Goal
                </h3>
              </div>
              <button
                onClick={async () => {
                  try {
                    await deleteMutation.mutateAsync(g._id);
                    toast.success("Goal deleted.");
                  } catch {
                    toast.error("Failed to delete goal.");
                  }
                }}
                className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete goal"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {formatCAD(g.targetAmount)}
            </p>
            <p className="text-xs text-slate-500">
              Target {g.targetDate.slice(0, 7)}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-400">
                  Need / month
                </p>
                <p className="font-semibold tabular-nums text-slate-700">
                  {formatCAD(proj.monthlyNeeded)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-400">
                  Status
                </p>
                <p
                  className={`font-semibold ${
                    proj.isOnTrack ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {proj.isOnTrack ? "On track" : "Behind"}
                </p>
              </div>
            </div>
            <button
              onClick={() => setEditing(editing === g._id ? null : g._id)}
              className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
            >
              {editing === g._id ? "Cancel" : "Edit target"}
            </button>
            {editing === g._id && (
              <GoalEditForm
                goal={g}
                onSave={async (amount, date) => {
                  try {
                    await upsertMutation.mutateAsync({
                      accountType: g.accountType,
                      targetAmount: amount,
                      targetDate: date,
                    });
                    toast.success("Goal updated.");
                    setEditing(null);
                  } catch {
                    toast.error("Failed to update goal.");
                  }
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function GoalEditForm({
  goal,
  onSave,
}: {
  goal: InvestmentGoal;
  onSave: (amount: number, date: string) => void;
}) {
  const [amount, setAmount] = useState(String(goal.targetAmount));
  const [date, setDate] = useState(goal.targetDate.slice(0, 10));
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      <Input
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Target $"
      />
      <Input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <Button
        size="sm"
        onClick={() => onSave(Number(amount), date)}
      >
        Save
      </Button>
    </div>
  );
}

// ─── Contribution Room Tracker ────────────────────────────────────────────

function ContributionRoomTracker({
  rooms,
  accounts,
  summary,
  year,
}: {
  rooms: ContributionRoom[];
  accounts: PortfolioAccount[];
  summary: PortfolioSummary | undefined;
  year: number;
}) {
  const { upsertMutation } = useContributionRoomMutations();
  const [editing, setEditing] = useState<string | null>(null);
  const [draftRoom, setDraftRoom] = useState("");
  const [draftLimit, setDraftLimit] = useState("");

  const subtypes: RegisteredSubtype[] = ["TFSA", "RRSP", "FHSA"];

  const ytdBySubtype = useMemo(() => {
    const map: Record<string, number> = {};
    if (!summary) return map;
    for (const item of summary.accounts) {
      const sub = item.account.accountSubtype;
      if (!sub) continue;
      map[sub] = (map[sub] ?? 0) + item.ytdContributions;
    }
    return map;
  }, [summary]);

  const hasAccountFor = (sub: RegisteredSubtype) =>
    accounts.some((a) => a.accountSubtype === sub);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl"
    >
      <h3 className="text-sm font-semibold text-slate-800">
        Contribution Room · {year}
      </h3>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-100">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Account</th>
              <th className="px-3 py-2 text-right font-semibold">
                Room ({year})
              </th>
              <th className="px-3 py-2 text-right font-semibold">YTD</th>
              <th className="px-3 py-2 text-right font-semibold">Remaining</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subtypes.map((sub) => {
              if (!hasAccountFor(sub)) return null;
              const room = rooms.find(
                (r) => r.accountType === sub && r.year === year
              );
              const ytd = ytdBySubtype[sub] ?? 0;
              const remaining = room
                ? remainingRoom(room.cumulativeRoom, ytd)
                : 0;
              const isEditing = editing === sub;
              return (
                <tr key={sub} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2 font-medium text-slate-700">
                    {sub}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                    {isEditing ? (
                      <input
                        type="number"
                        value={draftRoom}
                        onChange={(e) => setDraftRoom(e.target.value)}
                        className="w-28 rounded border border-slate-300 px-2 py-1 text-right text-xs"
                      />
                    ) : room ? (
                      formatCAD(room.cumulativeRoom)
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-500">
                    {formatCAD(ytd)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">
                    {room ? formatCAD(remaining) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {isEditing ? (
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={async () => {
                            try {
                              await upsertMutation.mutateAsync({
                                accountType: sub,
                                year,
                                annualLimit: Number(draftLimit) || Number(draftRoom),
                                cumulativeRoom: Number(draftRoom),
                              });
                              toast.success("Room updated.");
                              setEditing(null);
                            } catch {
                              toast.error("Failed.");
                            }
                          }}
                          className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditing(null)}
                          className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditing(sub);
                          setDraftRoom(String(room?.cumulativeRoom ?? ""));
                          setDraftLimit(String(room?.annualLimit ?? ""));
                        }}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}
