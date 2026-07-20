import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, PiggyBank, Lock, Building2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { formatCAD } from "@/lib/helpers/currency";
import { usePortfolioAccountMutations } from "../../hooks/useInvestments";
import type {
  PortfolioAccount,
  PortfolioAccountType,
  PortfolioOwner,
  RegisteredSubtype,
  CreatePortfolioAccountDto,
} from "../../types/investment.types";

interface Props {
  open: boolean;
  onClose: () => void;
  account?: PortfolioAccount | null;
  defaultType?: PortfolioAccountType;
}

const SUBTYPES: RegisteredSubtype[] = ["TFSA", "RRSP", "FHSA"];
const OWNERS: PortfolioOwner[] = ["Dishant", "Jhanvi"];

function addMonthsToDate(dateStr: string, months: number): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function PortfolioAccountForm({
  open,
  onClose,
  account,
  defaultType,
}: Props) {
  const isEdit = Boolean(account);
  const { createMutation, updateMutation } = usePortfolioAccountMutations();

  const [type, setType] = useState<PortfolioAccountType | null>(
    account?.type ?? defaultType ?? null
  );

  // Shared
  const [owner, setOwner] = useState<PortfolioOwner>(
    account?.owner ?? "Dishant"
  );
  const [name, setName] = useState(account?.name ?? "");
  const [institution, setInstitution] = useState(account?.institution ?? "");

  // Registered
  const [subtype, setSubtype] = useState<RegisteredSubtype>(
    account?.accountSubtype ?? "TFSA"
  );

  // GIC
  const [principal, setPrincipal] = useState(
    account?.gic ? String(account.gic.principal) : ""
  );
  const [interestRate, setInterestRate] = useState(
    account?.gic ? String(account.gic.interestRate) : ""
  );
  const [termMonths, setTermMonths] = useState(
    account?.gic ? String(account.gic.termMonths) : "12"
  );
  const [startDate, setStartDate] = useState(
    account?.gic?.startDate?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10)
  );
  const [maturityDate, setMaturityDate] = useState(
    account?.gic?.maturityDate?.slice(0, 10) ?? ""
  );
  const [autoRenew, setAutoRenew] = useState(
    account?.gic?.autoRenew ?? false
  );
  const [notes, setNotes] = useState("");

  // Auto-fill maturity for new GIC entries when term/startDate change
  useEffect(() => {
    if (type !== "gic" || isEdit) return;
    if (!startDate || !termMonths) return;
    setMaturityDate(addMonthsToDate(startDate, Number(termMonths)));
  }, [startDate, termMonths, type, isEdit]);

  // Auto-fill name for registered accounts
  useEffect(() => {
    if (type !== "registered" || isEdit) return;
    setName(`${subtype} — ${owner}`);
  }, [subtype, owner, type, isEdit]);

  useEffect(() => {
    if (!open) return;
    if (account) {
      setType(account.type);
      setOwner(account.owner);
      setName(account.name);
      setInstitution(account.institution ?? "");
      setSubtype(account.accountSubtype ?? "TFSA");
      if (account.gic) {
        setPrincipal(String(account.gic.principal));
        setInterestRate(String(account.gic.interestRate));
        setTermMonths(String(account.gic.termMonths));
        setStartDate(account.gic.startDate.slice(0, 10));
        setMaturityDate(account.gic.maturityDate.slice(0, 10));
        setAutoRenew(account.gic.autoRenew);
      }
    } else {
      setType(defaultType ?? null);
      setOwner("Dishant");
      setName("");
      setInstitution("");
      setSubtype("TFSA");
      setPrincipal("");
      setInterestRate("");
      setTermMonths("12");
      setStartDate(new Date().toISOString().slice(0, 10));
      setMaturityDate("");
      setAutoRenew(false);
      setNotes("");
    }
  }, [open, account, defaultType]);

  const projectedValue = useMemo(() => {
    if (type !== "gic") return 0;
    const p = Number(principal);
    const r = Number(interestRate);
    const t = Number(termMonths);
    if (!p || !r || !t) return 0;
    return p * Math.pow(1 + r / 100, t / 12);
  }, [type, principal, interestRate, termMonths]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return;

    try {
      if (isEdit && account) {
        const patch: Partial<CreatePortfolioAccountDto> = {
          owner,
          name,
          institution: institution || undefined,
        };
        if (type === "registered") {
          patch.accountSubtype = subtype;
        }
        if (type === "gic") {
          patch.gic = {
            principal: Number(principal),
            interestRate: Number(interestRate),
            termMonths: Number(termMonths),
            startDate,
            maturityDate,
            autoRenew,
          };
        }
        await updateMutation.mutateAsync({ id: account._id, dto: patch });
        toast.success("Account updated.");
      } else {
        const dto: CreatePortfolioAccountDto = {
          type,
          owner,
          name,
          institution: institution || undefined,
        };
        if (type === "registered") {
          dto.accountSubtype = subtype;
        }
        if (type === "gic") {
          dto.gic = {
            principal: Number(principal),
            interestRate: Number(interestRate),
            termMonths: Number(termMonths),
            startDate,
            maturityDate,
            autoRenew,
          };
        }
        await createMutation.mutateAsync(dto);
        toast.success("Account created.");
      }
      onClose();
    } catch {
      toast.error("Failed to save account.");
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
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? "Edit Account" : "Add Account"}
            </h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto p-5">
            {!isEdit && !type && (
              <div>
                <p className="mb-3 text-sm text-slate-600">Choose account type</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <TypeTile
                    icon={<PiggyBank className="h-5 w-5" />}
                    title="Registered"
                    subtitle="TFSA · RRSP · FHSA"
                    onClick={() => setType("registered")}
                  />
                  <TypeTile
                    icon={<Lock className="h-5 w-5" />}
                    title="GIC"
                    subtitle="Locked term"
                    onClick={() => setType("gic")}
                  />
                  <TypeTile
                    icon={<Building2 className="h-5 w-5" />}
                    title="Savings"
                    subtitle="HISA / chequing"
                    onClick={() => setType("savings")}
                  />
                </div>
              </div>
            )}

            {type && (
              <div className="space-y-4">
                {type === "registered" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        label="Owner"
                        value={owner}
                        onChange={(e) =>
                          setOwner(e.target.value as PortfolioOwner)
                        }
                        options={OWNERS.map((o) => ({ value: o, label: o }))}
                      />
                      <Select
                        label="Account Type"
                        value={subtype}
                        onChange={(e) =>
                          setSubtype(e.target.value as RegisteredSubtype)
                        }
                        options={SUBTYPES.map((s) => ({ value: s, label: s }))}
                      />
                    </div>
                    <Input
                      label="Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                    <Input
                      label="Institution (optional)"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                    />
                  </>
                )}

                {type === "gic" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        label="Owner"
                        value={owner}
                        onChange={(e) =>
                          setOwner(e.target.value as PortfolioOwner)
                        }
                        options={OWNERS.map((o) => ({ value: o, label: o }))}
                      />
                      <Input
                        label="Institution"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        required
                      />
                    </div>
                    <Input
                      label="Name"
                      placeholder="e.g. 1-Year GIC"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                    <div className="grid grid-cols-3 gap-3">
                      <Input
                        label="Principal ($)"
                        type="number"
                        step="0.01"
                        value={principal}
                        onChange={(e) => setPrincipal(e.target.value)}
                        required
                      />
                      <Input
                        label="Rate (%)"
                        type="number"
                        step="0.01"
                        value={interestRate}
                        onChange={(e) => setInterestRate(e.target.value)}
                        required
                      />
                      <Input
                        label="Term (months)"
                        type="number"
                        value={termMonths}
                        onChange={(e) => setTermMonths(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Start Date"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                      />
                      <Input
                        label="Maturity Date"
                        type="date"
                        value={maturityDate}
                        onChange={(e) => setMaturityDate(e.target.value)}
                        required
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={autoRenew}
                        onChange={(e) => setAutoRenew(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                      />
                      Auto-renew on maturity
                    </label>
                    <div>
                      <label className="text-sm font-medium text-slate-700">
                        Notes (optional)
                      </label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                      />
                    </div>
                    {projectedValue > 0 && (
                      <div className="rounded-xl bg-gradient-to-br from-emerald-50 to-indigo-50 px-4 py-3 text-sm">
                        <p className="text-xs uppercase tracking-wide text-slate-500">
                          Projected value at maturity
                        </p>
                        <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-700">
                          {formatCAD(projectedValue)}
                        </p>
                      </div>
                    )}
                  </>
                )}

                {type === "savings" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        label="Owner"
                        value={owner}
                        onChange={(e) =>
                          setOwner(e.target.value as PortfolioOwner)
                        }
                        options={OWNERS.map((o) => ({ value: o, label: o }))}
                      />
                      <Input
                        label="Institution"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        required
                      />
                    </div>
                    <Input
                      label="Name"
                      placeholder="e.g. EQ Bank HISA"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  {!isEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setType(null)}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    loading={createMutation.isPending || updateMutation.isPending}
                  >
                    {isEdit ? "Save" : "Create"}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function TypeTile({
  icon,
  title,
  subtitle,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-md"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 transition-transform group-hover:scale-110">
        {icon}
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <p className="text-[11px] text-slate-500">{subtitle}</p>
      </div>
    </button>
  );
}
