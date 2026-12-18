import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Repeat, Trash2, Pause, Play } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { formatCAD } from "@/lib/helpers/currency";
import {
  addDays,
  firstRunDate,
  formatScheduleDate,
  localToday,
  ordinal,
} from "../../utils/recurringSchedule";
import {
  usePortfolioEntryMutations,
  useRecurringConfigMutations,
  useRecurringConfigs,
} from "../../hooks/useInvestments";
import type {
  PortfolioAccount,
  EntryType,
  RecurringEntryType,
  RecurringFrequency,
} from "../../types/investment.types";

interface Props {
  open: boolean;
  onClose: () => void;
  accounts: PortfolioAccount[];
  preselectedAccountId?: string | null;
}

const ENTRY_TYPES_REGISTERED: EntryType[] = [
  "balance_snapshot",
  "contribution",
  "employer_match",
  "bonus_contribution",
  "withdrawal",
];
const ENTRY_TYPES_SAVINGS: EntryType[] = ["balance_snapshot", "withdrawal"];

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  balance_snapshot: "Balance Snapshot",
  contribution: "Contribution",
  employer_match: "Employer Match",
  bonus_contribution: "Bonus Contribution",
  withdrawal: "Withdrawal",
};

const FREQUENCIES: RecurringFrequency[] = ["monthly", "biweekly", "weekly"];
const DAY_OF_WEEK_OPTIONS = [
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
  { value: "0", label: "Sunday" },
];

const RECURRING_ALLOWED_TYPES: EntryType[] = [
  "contribution",
  "employer_match",
  "withdrawal",
];

function isRecurringType(t: EntryType): t is RecurringEntryType {
  return RECURRING_ALLOWED_TYPES.includes(t);
}

/** Day of month / weekday of a "YYYY-MM-DD" date, used to follow the chosen start date. */
function dayParts(date: string): { dayOfMonth: number; dayOfWeek: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    dayOfMonth: Number(date.slice(8, 10)),
    dayOfWeek: new Date(`${date}T00:00:00Z`).getUTCDay(),
  };
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function PortfolioEntryForm({
  open,
  onClose,
  accounts,
  preselectedAccountId,
}: Props) {
  const { createMutation: createEntry } = usePortfolioEntryMutations();
  const {
    createMutation: createRecurring,
    deleteMutation: deleteRecurring,
    toggleMutation: toggleRecurring,
  } = useRecurringConfigMutations();

  const [accountId, setAccountId] = useState<string>("");
  const [entryType, setEntryType] = useState<EntryType>("balance_snapshot");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localToday);
  const [notes, setNotes] = useState("");

  // Recurring fields
  const [recurringOn, setRecurringOn] = useState(false);
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [dayOfMonth, setDayOfMonth] = useState(() => String(dayParts(localToday())?.dayOfMonth ?? 1));
  const [dayOfWeek, setDayOfWeek] = useState(() => String(dayParts(localToday())?.dayOfWeek ?? 1));
  const [recurringStart, setRecurringStart] = useState(localToday);
  const [recurringEnd, setRecurringEnd] = useState("");

  useEffect(() => {
    if (!open) return;
    setAccountId(preselectedAccountId ?? accounts[0]?._id ?? "");
    setAmount("");
    setNotes("");
    const today = localToday();
    setDate(today);
    setRecurringOn(false);
    setFrequency("monthly");
    setDayOfMonth(String(dayParts(today)?.dayOfMonth ?? 1));
    setDayOfWeek(String(dayParts(today)?.dayOfWeek ?? 1));
    setRecurringStart(today);
    setRecurringEnd("");
  }, [open, preselectedAccountId, accounts]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a._id === accountId) ?? null,
    [accounts, accountId]
  );

  // Default entry type per account type
  useEffect(() => {
    if (!activeAccount) return;
    if (activeAccount.type === "registered") setEntryType("contribution");
    else if (activeAccount.type === "savings") setEntryType("balance_snapshot");
    else setEntryType("balance_snapshot");
  }, [activeAccount]);

  const { data: configs = [] } = useRecurringConfigs(
    accountId ? { accountId } : undefined
  );

  // Group accounts by type for the selector
  const groupedOptions = useMemo(() => {
    const groups: Record<string, PortfolioAccount[]> = {
      Registered: [],
      GIC: [],
      Savings: [],
    };
    for (const a of accounts) {
      if (!a.isActive) continue;
      if (a.type === "registered") groups.Registered.push(a);
      else if (a.type === "gic") groups.GIC.push(a);
      else groups.Savings.push(a);
    }
    return groups;
  }, [accounts]);

  const availableEntryTypes: EntryType[] = useMemo(() => {
    if (!activeAccount) return ENTRY_TYPES_REGISTERED;
    if (activeAccount.type === "registered") return ENTRY_TYPES_REGISTERED;
    if (activeAccount.type === "savings") return ENTRY_TYPES_SAVINGS;
    return [];
  }, [activeAccount]);

  const showRecurringToggle = isRecurringType(entryType);

  // The first auto-post: the first matching day on or after the start date. The entry posted
  // now (dated `date`) already covers that day and anything before it, so the schedule starts
  // the day after it at the earliest; otherwise the first payment would be posted twice.
  const dom = Number(dayOfMonth);
  const dayOfMonthValid = Number.isInteger(dom) && dom >= 1 && dom <= 31;
  const firstRun = useMemo(() => {
    const start = recurringStart || localToday();
    const afterEntry = date ? addDays(date, 1) : start;
    const from = start > afterEntry ? start : afterEntry;
    if (frequency === "monthly" && !dayOfMonthValid) return null;
    return firstRunDate(frequency, from, dom, Number(dayOfWeek));
  }, [recurringStart, date, frequency, dom, dayOfMonthValid, dayOfWeek]);

  const recurringPreview = useMemo(() => {
    if (!recurringOn || !amount || !firstRun) return "";
    const then =
      frequency === "monthly"
        ? `then every month on the ${ordinal(dom)}${dom > 28 ? " (the last day in shorter months)" : ""}`
        : `then every ${frequency === "biweekly" ? "other " : ""}${WEEKDAY_NAMES[Number(dayOfWeek)]}`;
    const coversStart =
      recurringStart && recurringStart <= date
        ? ` The entry you're posting now (${formatScheduleDate(date)}) counts as the first one.`
        : "";
    return `First auto-post: ${formatCAD(Number(amount))} on ${formatScheduleDate(firstRun)}, ${then}.${coversStart}`;
  }, [recurringOn, amount, firstRun, frequency, dom, dayOfWeek, recurringStart, date]);

  /** A new start date also sets the day it repeats on; either can still be changed after. */
  const handleStartChange = (value: string) => {
    setRecurringStart(value);
    const parts = dayParts(value);
    if (!parts) return;
    setDayOfMonth(String(parts.dayOfMonth));
    setDayOfWeek(String(parts.dayOfWeek));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    if (activeAccount.type === "gic") {
      toast.error("GIC balance is derived from principal — edit the GIC account to update.");
      return;
    }

    try {
      // 1. Post the one-off entry
      await createEntry.mutateAsync({
        accountId: activeAccount._id,
        date,
        type: entryType,
        amount: Number(amount),
        notes: notes || undefined,
      });

      // 2. Create recurring config if requested
      if (recurringOn && isRecurringType(entryType)) {
        if (!firstRun) {
          toast.error("Day of month must be between 1 and 31.");
          return;
        }
        await createRecurring.mutateAsync({
          accountId: activeAccount._id,
          entryType,
          amount: Number(amount),
          frequency,
          dayOfMonth: frequency === "monthly" ? Number(dayOfMonth) : undefined,
          dayOfWeek:
            frequency !== "monthly" ? Number(dayOfWeek) : undefined,
          startDate: firstRun,
          endDate: recurringEnd || undefined,
          notes: notes.trim() || undefined,
        });
        toast.success("Entry posted and recurring schedule created.");
      } else {
        toast.success("Entry posted.");
      }
      onClose();
    } catch {
      toast.error("Failed to save entry.");
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ type: "spring", damping: 24, stiffness: 220 }}
          className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Add Entry</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="max-h-[80vh] space-y-4 overflow-y-auto p-5"
          >
            {/* Account selector */}
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-slate-700">Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                {Object.entries(groupedOptions).map(([group, list]) =>
                  list.length > 0 ? (
                    <optgroup key={group} label={group}>
                      {list.map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.name} ({a.owner})
                        </option>
                      ))}
                    </optgroup>
                  ) : null
                )}
              </select>
            </div>

            {activeAccount?.type === "gic" ? (
              <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                GIC balance is set from principal — edit the GIC account to update.
              </div>
            ) : (
              <>
                <Select
                  label="Entry Type"
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value as EntryType)}
                  options={availableEntryTypes.map((t) => ({
                    value: t,
                    label: ENTRY_TYPE_LABELS[t],
                  }))}
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Amount ($)"
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                  <Input
                    label="Date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium text-slate-700">
                    Notes (optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                  />
                </div>

                {showRecurringToggle && (
                  <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/60 to-indigo-50/60 p-4">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <Repeat className="h-4 w-4 text-violet-600" />
                        Make this recurring
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          recurringOn ? "bg-violet-600" : "bg-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={recurringOn}
                          onChange={(e) => setRecurringOn(e.target.checked)}
                          className="sr-only"
                        />
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            recurringOn ? "translate-x-4" : "translate-x-0.5"
                          }`}
                        />
                      </span>
                    </label>

                    {recurringOn && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="mt-4 space-y-3 overflow-hidden"
                      >
                        <div className="flex flex-wrap gap-2">
                          {FREQUENCIES.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setFrequency(f)}
                              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-all ${
                                frequency === f
                                  ? "bg-violet-600 text-white shadow"
                                  : "bg-white text-slate-600 hover:bg-violet-100"
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>

                        {frequency === "monthly" ? (
                          <Input
                            label="Day of month (1–31)"
                            type="number"
                            min={1}
                            max={31}
                            value={dayOfMonth}
                            onChange={(e) => setDayOfMonth(e.target.value)}
                          />
                        ) : (
                          <Select
                            label="Day of week"
                            value={dayOfWeek}
                            onChange={(e) => setDayOfWeek(e.target.value)}
                            options={DAY_OF_WEEK_OPTIONS}
                          />
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <Input
                            label="Start date"
                            type="date"
                            value={recurringStart}
                            onChange={(e) => handleStartChange(e.target.value)}
                          />
                          <Input
                            label="End date (optional — blank = forever)"
                            type="date"
                            value={recurringEnd}
                            onChange={(e) => setRecurringEnd(e.target.value)}
                          />
                        </div>

                        {recurringPreview && (
                          <p className="rounded-lg bg-white/70 px-3 py-2 text-xs text-violet-800">
                            {recurringPreview}
                          </p>
                        )}
                      </motion.div>
                    )}
                  </div>
                )}

                {configs.length > 0 && (
                  <details className="rounded-2xl border border-slate-200 bg-slate-50/60">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-700">
                      Recurring Contributions ({configs.length})
                    </summary>
                    <div className="space-y-2 px-4 pb-3">
                      {configs.map((c) => (
                        <div
                          key={c._id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-800 tabular-nums">
                              {formatCAD(c.amount)} every {c.frequency}
                              {c.frequency === "monthly" && c.dayOfMonth
                                ? ` on the ${ordinal(c.dayOfMonth)}`
                                : ""}
                            </p>
                            {c.notes && (
                              <p className="max-w-[16rem] truncate text-[11px] text-slate-600" title={c.notes}>
                                📝 {c.notes}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-500">
                              Next: {formatScheduleDate(c.nextRunDate)} ·{" "}
                              <span
                                className={
                                  c.isActive
                                    ? "text-emerald-600"
                                    : "text-slate-400"
                                }
                              >
                                {c.isActive ? "Active" : "Paused"}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleRecurring.mutate(c._id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              aria-label={c.isActive ? "Pause" : "Resume"}
                            >
                              {c.isActive ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRecurring.mutate(c._id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={createEntry.isPending || createRecurring.isPending}
                  >
                    Post Entry
                  </Button>
                </div>
              </>
            )}
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
