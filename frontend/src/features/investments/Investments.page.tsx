import { useState } from "react";
import { PageHeader } from "@/layout/PageHeader";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { useInvestments, useInvestmentSummary } from "./hooks/useInvestments";
import { AccountCardGrid } from "./components/organisms/AccountCardGrid";
import { PortfolioAreaChart } from "./components/organisms/PortfolioAreaChart";
import { SnapshotForm } from "./components/organisms/SnapshotForm";
import type { AccountType } from "@/lib/constants/enums";
import type { Investment } from "./types/investment.types";

export function InvestmentsPage() {
  const { data: investments = [], isLoading } = useInvestments();
  const { data: summary, isLoading: summaryLoading } = useInvestmentSummary();

  const [formOpen, setFormOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<AccountType | undefined>();
  const [editingSnapshot, setEditingSnapshot] = useState<Investment | null>(null);

  const handleAddEdit = (accountType: AccountType, snapshot?: Investment) => {
    setSelectedAccount(accountType);
    setEditingSnapshot(snapshot ?? null);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setSelectedAccount(undefined);
    setEditingSnapshot(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Investments"
        subtitle="Track your investment portfolio across all accounts"
      />

      {/* Total Portfolio Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex items-center gap-4">
        <div>
          <p className="text-sm text-slate-500 mb-1">Total Portfolio</p>
          {summaryLoading ? (
            <Skeleton className="h-8 w-40" />
          ) : (
            <AmountDisplay
              amount={summary?.totalPortfolio ?? 0}
              className="text-3xl font-bold"
            />
          )}
        </div>
      </div>

      {/* Portfolio chart */}
      {summaryLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <PortfolioAreaChart history={summary?.history ?? []} />
      )}

      {/* Account grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : (
        <AccountCardGrid investments={investments} onAddEdit={handleAddEdit} />
      )}

      <SnapshotForm
        open={formOpen}
        onClose={handleCloseForm}
        accountType={selectedAccount}
        snapshot={editingSnapshot}
      />
    </div>
  );
}
