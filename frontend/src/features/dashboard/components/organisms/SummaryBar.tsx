import { DollarSign, CreditCard, TrendingUp, PiggyBank } from "lucide-react";
import { motion } from "framer-motion";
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

const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1, delayChildren: 0.05 },
  },
};

export function SummaryBar({ kpis, loading }: SummaryBarProps) {
  return (
    <motion.div
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <StatCard
        label="Total Income"
        value={kpis?.totalIncome ?? 0}
        trend={kpis ? pctChange(kpis.totalIncome, kpis.prevTotalIncome) : undefined}
        icon={<DollarSign className="h-5 w-5" />}
        accentColor="#10b981"
        glowColor="rgba(16,185,129,0.25)"
        loading={loading}
      />
      <StatCard
        label="Total Expenses"
        value={kpis?.totalExpenses ?? 0}
        trend={kpis ? pctChange(kpis.totalExpenses, kpis.prevTotalExpenses) : undefined}
        icon={<CreditCard className="h-5 w-5" />}
        accentColor="#f43f5e"
        glowColor="rgba(244,63,94,0.25)"
        loading={loading}
      />
      <StatCard
        label="Savings Rate"
        value={kpis?.savingsRate ?? 0}
        format="percent"
        subtitle="of total income"
        icon={<PiggyBank className="h-5 w-5" />}
        accentColor="#a78bfa"
        glowColor="rgba(167,139,250,0.25)"
        loading={loading}
      />
      <StatCard
        label="Total Investments"
        value={kpis?.totalInvestments ?? 0}
        subtitle="all accounts"
        icon={<TrendingUp className="h-5 w-5" />}
        accentColor="#22d3ee"
        glowColor="rgba(34,211,238,0.25)"
        loading={loading}
      />
    </motion.div>
  );
}
