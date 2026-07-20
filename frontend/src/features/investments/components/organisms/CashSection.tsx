import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Building2,
  Plus,
  Pencil,
  RefreshCw,
  AlertCircle,
  Lock,
  Trash2,
  List,
} from "lucide-react";
import { Button } from "@/shared/atoms/Button/Button";
import { formatCAD } from "@/lib/helpers/currency";
import { gicAccruedValue } from "../../utils/projections";
import type {
  PortfolioAccount,
  PortfolioSummary,
} from "../../types/investment.types";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";

interface Props {
  accounts: PortfolioAccount[];
  summary: PortfolioSummary | undefined;
  ownerFilter: OwnerFilter;
  onAddEntry: (accountId: string) => void;
  onEditAccount: (account: PortfolioAccount) => void;
  onDeleteAccount: (account: PortfolioAccount) => void;
  onViewEntries: (account: PortfolioAccount) => void;
  onAddAccount: (type: "gic" | "savings") => void;
}

export function CashSection({
  accounts,
  summary,
  ownerFilter,
  onAddEntry,
  onEditAccount,
  onDeleteAccount,
  onViewEntries,
  onAddAccount,
}: Props) {
  const ownerScoped = useMemo(
    () =>
      accounts.filter((a) =>
        ownerFilter === "Family" ? true : a.owner === ownerFilter
      ),
    [accounts, ownerFilter]
  );

  const savings = useMemo(
    () => ownerScoped.filter((a) => a.type === "savings"),
    [ownerScoped]
  );
  const gics = useMemo(
    () => ownerScoped.filter((a) => a.type === "gic"),
    [ownerScoped]
  );

  const summaryById = useMemo(() => {
    const map: Record<
      string,
      NonNullable<PortfolioSummary["accounts"]>[number]
    > = {};
    if (!summary) return map;
    for (const item of summary.accounts) {
      map[item.account._id] = item;
    }
    return map;
  }, [summary]);

  return (
    <div className="flex flex-col gap-6">
      {/* Savings */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">
            Savings Accounts
          </h3>
          <Button size="sm" variant="ghost" onClick={() => onAddAccount("savings")}>
            <Plus className="h-3.5 w-3.5" />
            Add Savings
          </Button>
        </div>

        {savings.length === 0 ? (
          <EmptySub
            label="No savings accounts yet."
            cta="Add Savings Account"
            onClick={() => onAddAccount("savings")}
          />
        ) : (
          <motion.div
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.05 } },
            }}
          >
            {savings.map((a) => (
              <motion.div
                key={a._id}
                variants={{
                  hidden: { opacity: 0, y: 14 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { type: "spring", damping: 22, stiffness: 220 },
                  },
                }}
              >
                <SavingsCard
                  account={a}
                  summaryItem={summaryById[a._id]}
                  onAddEntry={() => onAddEntry(a._id)}
                  onEditAccount={() => onEditAccount(a)}
                  onDeleteAccount={() => onDeleteAccount(a)}
                  onViewEntries={() => onViewEntries(a)}
                />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>

      {/* GICs */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">GICs</h3>
          <Button size="sm" variant="ghost" onClick={() => onAddAccount("gic")}>
            <Plus className="h-3.5 w-3.5" />
            Add GIC
          </Button>
        </div>

        {gics.length === 0 ? (
          <EmptySub
            label="No GICs yet."
            cta="Add a GIC"
            onClick={() => onAddAccount("gic")}
          />
        ) : (
          <>
            <GICSummaryRow gics={gics} />
            <motion.div
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.05 } },
              }}
            >
              {gics.map((a) => (
                <motion.div
                  key={a._id}
                  variants={{
                    hidden: { opacity: 0, y: 14 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { type: "spring", damping: 22, stiffness: 220 },
                    },
                  }}
                >
                  <GICCard
                    account={a}
                    onEditAccount={() => onEditAccount(a)}
                    onDeleteAccount={() => onDeleteAccount(a)}
                  />
                </motion.div>
              ))}
            </motion.div>

            <GICMaturityTimeline gics={gics} />
          </>
        )}
      </div>
    </div>
  );
}

// ─── Savings Card ─────────────────────────────────────────────────────────

function SavingsCard({
  account,
  summaryItem,
  onAddEntry,
  onEditAccount,
  onDeleteAccount,
  onViewEntries,
}: {
  account: PortfolioAccount;
  summaryItem:
    | NonNullable<PortfolioSummary["accounts"]>[number]
    | undefined;
  onAddEntry: () => void;
  onEditAccount: () => void;
  onDeleteAccount: () => void;
  onViewEntries: () => void;
}) {
  const balance = summaryItem?.latestBalance ?? 0;
  const ownerBadge =
    account.owner === "Dishant"
      ? "bg-indigo-100 text-indigo-700"
      : "bg-rose-100 text-rose-700";

  return (
    <div className="group flex h-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.10)] backdrop-blur-xl transition-all hover:shadow-[0_8px_40px_-8px_rgba(99,102,241,0.18)]">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              {account.institution ?? "—"}
            </p>
            <h4 className="text-sm font-semibold text-slate-800">
              {account.name}
            </h4>
            <span
              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${ownerBadge}`}
            >
              {account.owner}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-0.5 opacity-0 transition-all group-hover:opacity-100">
          <button
            onClick={onEditAccount}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Edit"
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

      <p className="text-2xl font-bold tabular-nums text-slate-900">
        {formatCAD(balance)}
      </p>

      <div className="mt-auto flex items-center gap-1">
        <Button size="sm" variant="ghost" onClick={onAddEntry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Update Balance
        </Button>
        <Button size="sm" variant="ghost" onClick={onViewEntries}>
          <List className="h-3.5 w-3.5" />
          Entries
        </Button>
      </div>
    </div>
  );
}

// ─── GIC Summary ──────────────────────────────────────────────────────────

function GICSummaryRow({ gics }: { gics: PortfolioAccount[] }) {
  const principal = gics.reduce(
    (sum, g) => sum + (g.gic?.principal ?? 0),
    0
  );
  const projected = gics.reduce(
    (sum, g) => sum + (g.projectedValue ?? g.gic?.principal ?? 0),
    0
  );
  const active = gics.filter((g) => g.gic?.status === "active").length;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs">
      <span className="text-slate-500">
        Principal:{" "}
        <span className="font-semibold tabular-nums text-slate-800">
          {formatCAD(principal)}
        </span>
      </span>
      <span className="text-slate-500">
        Projected:{" "}
        <span className="font-semibold tabular-nums text-emerald-700">
          {formatCAD(projected)}
        </span>
      </span>
      <span className="text-slate-500">
        Active: <span className="font-semibold text-slate-800">{active}</span>
      </span>
    </div>
  );
}

// ─── GIC Card ─────────────────────────────────────────────────────────────

function GICCard({
  account,
  onEditAccount,
  onDeleteAccount,
}: {
  account: PortfolioAccount;
  onEditAccount: () => void;
  onDeleteAccount: () => void;
}) {
  const gic = account.gic;
  if (!gic) return null;

  const projected =
    account.projectedValue ??
    gicAccruedValue(gic.principal, gic.interestRate, gic.startDate, gic.maturityDate);
  const gain = projected - gic.principal;

  const start = new Date(gic.startDate).getTime();
  const maturity = new Date(gic.maturityDate).getTime();
  const now = Date.now();
  const totalMs = maturity - start;
  const elapsedMs = Math.max(0, Math.min(totalMs, now - start));
  const progressPct =
    totalMs > 0 ? Math.round((elapsedMs / totalMs) * 100) : 100;

  const progressColor =
    progressPct >= 90
      ? "bg-rose-500"
      : progressPct >= 75
      ? "bg-amber-500"
      : "bg-indigo-500";

  const daysUntilMaturity =
    account.daysUntilMaturity ??
    Math.max(0, Math.round((maturity - now) / (1000 * 60 * 60 * 24)));
  const maturingSoon = daysUntilMaturity <= 60 && gic.status === "active";

  const statusChip = (() => {
    if (gic.status === "matured")
      return { className: "bg-slate-100 text-slate-600", label: "Matured" };
    if (gic.status === "redeemed")
      return { className: "bg-slate-100 text-slate-500", label: "Redeemed" };
    return { className: "bg-emerald-100 text-emerald-700", label: "Active" };
  })();

  const ownerBadge =
    account.owner === "Dishant"
      ? "bg-indigo-100 text-indigo-700"
      : "bg-rose-100 text-rose-700";

  return (
    <div className="group relative flex h-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.10)] backdrop-blur-xl transition-all hover:shadow-[0_8px_40px_-8px_rgba(99,102,241,0.18)]">
      <div className="absolute right-4 top-4 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm tabular-nums">
        {gic.interestRate.toFixed(2)}% p.a.
      </div>

      <div className="flex items-start justify-between pr-20">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              {account.institution ?? "—"}
            </p>
            <h4 className="text-sm font-semibold text-slate-800">
              {account.name}
            </h4>
            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ownerBadge}`}
              >
                {account.owner}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusChip.className}`}
              >
                {statusChip.label}
              </span>
            </div>
          </div>
        </div>
        <div className="absolute right-2 bottom-2 flex items-center gap-0.5 opacity-0 transition-all group-hover:opacity-100">
          <button
            onClick={onEditAccount}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Edit"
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

      <div>
        <div className="flex items-baseline gap-2">
          <span className="text-xs text-slate-500">Principal</span>
          <span className="text-sm font-semibold tabular-nums text-slate-700">
            {formatCAD(gic.principal)}
          </span>
          <span className="text-slate-300">→</span>
          <span className="text-base font-bold tabular-nums text-emerald-700">
            {formatCAD(projected)}
          </span>
          <span className="text-[11px] font-semibold tabular-nums text-emerald-600">
            (+{formatCAD(gain)})
          </span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>Term progress</span>
          <span className="tabular-nums">{progressPct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className={`h-full ${progressColor}`}
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>Matures {gic.maturityDate.slice(0, 10)}</span>
        {gic.autoRenew && (
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            Auto-renew
          </span>
        )}
      </div>

      {maturingSoon && (
        <motion.div
          animate={{ opacity: [1, 0.6, 1] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700"
        >
          <AlertCircle className="h-3 w-3" />
          Matures in {daysUntilMaturity} day{daysUntilMaturity === 1 ? "" : "s"}
        </motion.div>
      )}
    </div>
  );
}

// ─── Maturity Timeline ────────────────────────────────────────────────────

function GICMaturityTimeline({ gics }: { gics: PortfolioAccount[] }) {
  const upcoming = gics.filter((g) => {
    if (!g.gic || g.gic.status !== "active") return false;
    const days =
      g.daysUntilMaturity ??
      Math.round(
        (new Date(g.gic.maturityDate).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      );
    return days >= 0 && days <= 365;
  });

  if (upcoming.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mt-5 rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)] backdrop-blur-xl"
    >
      <h4 className="text-sm font-semibold text-slate-800">
        GIC Maturity Timeline · Next 12 months
      </h4>
      <div className="mt-4 relative h-16 overflow-x-auto">
        <div className="relative h-full min-w-[600px]">
          <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-slate-200" />
          <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-[10px] text-slate-400">
            <span>Today</span>
            <span>12mo</span>
          </div>
          {upcoming.map((g) => {
            const days =
              g.daysUntilMaturity ??
              Math.round(
                (new Date(g.gic!.maturityDate).getTime() - Date.now()) /
                  (1000 * 60 * 60 * 24)
              );
            const posPct = Math.min(98, (days / 365) * 100);
            return (
              <div
                key={g._id}
                className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${posPct}%` }}
              >
                <div className="flex h-3 w-3 items-center justify-center rounded-full bg-indigo-500 ring-4 ring-indigo-100" />
                <div className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                  {g.name} · {days}d
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Empty Sub ────────────────────────────────────────────────────────────

function EmptySub({
  label,
  cta,
  onClick,
}: {
  label: string;
  cta: string;
  onClick: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-center">
      <p className="text-sm text-slate-500">{label}</p>
      <Button size="sm" variant="ghost" onClick={onClick} className="mt-2">
        <Plus className="h-3.5 w-3.5" />
        {cta}
      </Button>
    </div>
  );
}
