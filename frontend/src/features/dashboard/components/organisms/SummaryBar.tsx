import { DollarSign, CreditCard, TrendingUp, PiggyBank } from "lucide-react";
import { StatCard } from "../molecules/StatCard";
import type { KpiData } from "../../types/dashboard.types";

interface SummaryBarProps {
  kpis?: KpiData;
  loading?: boolean;
}

function pctChange(current: number, prev: number): number {
  if (prev === 0) return 0;
  return ((current - prev) / prev) * 100;
}

export function SummaryBar({ kpis, loading }: SummaryBarProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        label="Total Income"
        value={kpis?.totalIncome ?? 0}
        trend={kpis ? pctChange(kpis.totalIncome, kpis.prevTotalIncome) : undefined}
        icon={<DollarSign className="h-5 w-5" />}
        accentColor="#059669"
        loading={loading}
      />
      <StatCard
        label="Total Expenses"
        value={kpis?.totalExpenses ?? 0}
        trend={kpis ? pctChange(kpis.totalExpenses, kpis.prevTotalExpenses) : undefined}
        icon={<CreditCard className="h-5 w-5" />}
        accentColor="#e11d48"
        loading={loading}
      />
      <StatCard
        label="Savings Rate"
        value={kpis?.savingsRate ?? 0}
        format="percent"
        subtitle="of total income"
        icon={<PiggyBank className="h-5 w-5" />}
        accentColor="#4f46e5"
        loading={loading}
      />
      <StatCard
        label="Total Investments"
        value={kpis?.totalInvestments ?? 0}
        subtitle="all accounts"
        icon={<TrendingUp className="h-5 w-5" />}
        accentColor="#0891b2"
        loading={loading}
      />
    </div>
  );
}
