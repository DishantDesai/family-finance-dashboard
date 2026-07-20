import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { PageHeader } from "@/layout/PageHeader";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { useAppDispatch, useAppSelector } from "@/store";
import { setSelectedMonth } from "@/store/slices/uiSlice";
import { getPrevMonth } from "@/lib/helpers/dates";
import {
  usePortfolioSummary,
  usePortfolioAccounts,
  useInvestmentGoals,
  useContributionRooms,
  useRecurringConfigs,
  usePortfolioAccountMutations,
} from "./hooks/useInvestments";
import { TotalSavingsBanner } from "./components/organisms/TotalSavingsBanner";
import { RegisteredAccountsSection } from "./components/organisms/RegisteredAccountsSection";
import { CashSection } from "./components/organisms/CashSection";
import { MilestonesSection } from "./components/organisms/MilestonesSection";
import { PortfolioAccountForm } from "./components/organisms/PortfolioAccountForm";
import { PortfolioEntryForm } from "./components/organisms/PortfolioEntryForm";
import { AccountEntriesDrawer } from "./components/organisms/AccountEntriesDrawer";
import type {
  PortfolioAccount,
  PortfolioAccountType,
} from "./types/investment.types";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";
const OWNER_OPTIONS: OwnerFilter[] = ["Family", "Dishant", "Jhanvi"];

export function InvestmentsPage() {
  const dispatch = useAppDispatch();
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);
  const currentYear = new Date().getFullYear();

  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("Family");
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccount, setEditingAccount] =
    useState<PortfolioAccount | null>(null);
  const [defaultNewType, setDefaultNewType] = useState<
    PortfolioAccountType | undefined
  >(undefined);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null
  );
  const [viewingAccount, setViewingAccount] = useState<PortfolioAccount | null>(
    null
  );

  const { deleteMutation: deleteAccountMutation } =
    usePortfolioAccountMutations();

  const { data: summary, isLoading: summaryLoading } =
    usePortfolioSummary(selectedMonth);
  const { data: prevSummary } = usePortfolioSummary(getPrevMonth(selectedMonth));
  const { data: accounts = [], isLoading: accountsLoading } =
    usePortfolioAccounts();
  const { data: goals = [] } = useInvestmentGoals();
  const { data: rooms = [] } = useContributionRooms(currentYear);
  const { data: recurringConfigs = [] } = useRecurringConfigs();

  const totalSavingsForOwner = useMemo(() => {
    if (!summary) return 0;
    if (ownerFilter === "Family") return summary.totalSavings;
    return summary.byOwner[ownerFilter].total;
  }, [summary, ownerFilter]);

  const prevTotalForOwner = useMemo(() => {
    if (!prevSummary) return undefined;
    if (ownerFilter === "Family") return prevSummary.totalSavings;
    return prevSummary.byOwner[ownerFilter].total;
  }, [prevSummary, ownerFilter]);

  const openAddEntry = (accountId: string) => {
    setSelectedAccountId(accountId);
    setShowEntryForm(true);
  };

  const openEditAccount = (account: PortfolioAccount) => {
    setEditingAccount(account);
    setDefaultNewType(undefined);
    setShowAccountForm(true);
  };

  const openAddAccount = (type?: PortfolioAccountType) => {
    setEditingAccount(null);
    setDefaultNewType(type);
    setShowAccountForm(true);
  };

  const handleDeleteAccount = (account: PortfolioAccount) => {
    if (
      !window.confirm(
        `Delete "${account.name}"? All its entries will be removed. This cannot be undone.`
      )
    )
      return;
    deleteAccountMutation.mutate(account._id, {
      onSuccess: () => {
        toast.success("Account deleted.");
        // Close the entries drawer if it was showing the deleted account.
        setViewingAccount((cur) => (cur?._id === account._id ? null : cur));
      },
      onError: () => toast.error("Failed to delete account."),
    });
  };

  const isLoading = accountsLoading || summaryLoading;
  const hasAccounts = accounts.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Savings & Investments"
        subtitle="Registered accounts, GICs, savings, and milestones"
        showMonthPicker={false}
        actions={
          <div className="flex items-center gap-2">
            <MonthNavigator
              selectedMonth={selectedMonth}
              earliestMonth={null}
              onChange={(m) => dispatch(setSelectedMonth(m))}
            />
            <Button onClick={() => openAddAccount()}>
              <Plus className="h-4 w-4" />
              Add Account
            </Button>
          </div>
        }
      />

      {/* Owner filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          View as
        </span>
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
          {OWNER_OPTIONS.map((opt) => (
            <button
              key={opt}
              onClick={() => setOwnerFilter(opt)}
              className={[
                "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
                ownerFilter === opt
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-600 hover:bg-white",
              ].join(" ")}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : !hasAccounts ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-12">
          <EmptyState
            title="No accounts yet"
            description="Add your first account to start tracking savings and investments."
            icon="🌱"
            action={{
              label: "Add Account",
              onClick: () => openAddAccount(),
            }}
          />
        </div>
      ) : (
        <>
          <TotalSavingsBanner
            summary={summary}
            ownerFilter={ownerFilter}
            isLoading={summaryLoading}
            selectedMonth={selectedMonth}
          />

          <SectionHeading
            title="Registered Accounts"
            subtitle="TFSA · RRSP · FHSA"
          />
          <RegisteredAccountsSection
            accounts={accounts}
            summary={summary}
            goals={goals}
            rooms={rooms}
            recurringConfigs={recurringConfigs}
            ownerFilter={ownerFilter}
            selectedMonth={selectedMonth}
            onAddEntry={openAddEntry}
            onEditAccount={openEditAccount}
            onDeleteAccount={handleDeleteAccount}
            onViewEntries={setViewingAccount}
            onAddAccount={() => openAddAccount("registered")}
          />

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="my-2 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent"
          />

          <SectionHeading
            title="GICs & Savings"
            subtitle="Cash and fixed income"
          />
          <CashSection
            accounts={accounts}
            summary={summary}
            ownerFilter={ownerFilter}
            onAddEntry={openAddEntry}
            onEditAccount={openEditAccount}
            onDeleteAccount={handleDeleteAccount}
            onViewEntries={setViewingAccount}
            onAddAccount={(t) => openAddAccount(t)}
          />

          <MilestonesSection
            totalSavings={totalSavingsForOwner}
            prevMonthSavings={prevTotalForOwner}
          />
        </>
      )}

      <PortfolioAccountForm
        open={showAccountForm}
        onClose={() => {
          setShowAccountForm(false);
          setEditingAccount(null);
          setDefaultNewType(undefined);
        }}
        account={editingAccount}
        defaultType={defaultNewType}
      />

      <PortfolioEntryForm
        open={showEntryForm}
        onClose={() => {
          setShowEntryForm(false);
          setSelectedAccountId(null);
        }}
        accounts={accounts}
        preselectedAccountId={selectedAccountId}
      />

      <AccountEntriesDrawer
        open={!!viewingAccount}
        account={viewingAccount}
        onClose={() => setViewingAccount(null)}
      />
    </div>
  );
}

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}
