import { ACCOUNT_TYPES } from "@/lib/constants/enums";
import type { AccountType } from "@/lib/constants/enums";
import type { Investment } from "../../types/investment.types";
import { AccountCard } from "./AccountCard";

interface AccountCardGridProps {
  investments: Investment[];
  onAddEdit: (accountType: AccountType, snapshot?: Investment) => void;
}

export function AccountCardGrid({ investments, onAddEdit }: AccountCardGridProps) {
  const latestByAccount = new Map<AccountType, Investment>();

  investments.forEach((inv) => {
    const existing = latestByAccount.get(inv.accountType);
    if (!existing || inv.month > existing.month) {
      latestByAccount.set(inv.accountType, inv);
    }
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {ACCOUNT_TYPES.map((accountType) => (
        <AccountCard
          key={accountType}
          accountType={accountType}
          latestSnapshot={latestByAccount.get(accountType)}
          onAddEdit={onAddEdit}
        />
      ))}
    </div>
  );
}
