import { TrendingUp } from "lucide-react";
import { Button } from "@/shared/atoms/Button/Button";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { ACCOUNT_LABELS } from "@/lib/constants/enums";
import type { AccountType } from "@/lib/constants/enums";
import type { Investment } from "../../types/investment.types";

interface AccountCardProps {
  accountType: AccountType;
  latestSnapshot?: Investment;
  onAddEdit: (accountType: AccountType, snapshot?: Investment) => void;
}

export function AccountCard({ accountType, latestSnapshot, onAddEdit }: AccountCardProps) {
  const label = ACCOUNT_LABELS[accountType];
  const balance = latestSnapshot?.balance ?? 0;
  const contribution = latestSnapshot?.contribution ?? 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-indigo-50 rounded-lg p-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 leading-tight">{label}</p>
            {latestSnapshot?.month && (
              <p className="text-xs text-slate-400 mt-0.5">As of {latestSnapshot.month}</p>
            )}
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-400 mb-1">Balance</p>
        <AmountDisplay amount={balance} className="text-xl" />
      </div>

      <div className="flex items-center justify-between text-sm">
        <div>
          <p className="text-xs text-slate-400">Contribution</p>
          <AmountDisplay amount={contribution} showSign className="text-sm" />
        </div>
        {latestSnapshot?.withdrawals ? (
          <div>
            <p className="text-xs text-slate-400">Withdrawals</p>
            <AmountDisplay amount={-latestSnapshot.withdrawals} showSign className="text-sm" />
          </div>
        ) : null}
      </div>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => onAddEdit(accountType, latestSnapshot)}
        className="w-full"
      >
        {latestSnapshot ? "Edit Snapshot" : "Add Snapshot"}
      </Button>
    </div>
  );
}
