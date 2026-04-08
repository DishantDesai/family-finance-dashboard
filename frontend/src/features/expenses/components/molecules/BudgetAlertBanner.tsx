import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { AlertBanner } from "@/shared/molecules/AlertBanner/AlertBanner";
import { apiClient } from "@/lib/api/client";
import { formatCAD } from "@/lib/helpers/currency";

interface MonthlyBudgetStatus {
  totalBudget: number;
  totalActual: number;
  isOverBudget: boolean;
  isNearBudget: boolean;
  utilizationPct: number;
}

async function fetchBudgetStatus(month: string): Promise<MonthlyBudgetStatus> {
  const res = await apiClient.get<{ data: MonthlyBudgetStatus }>("/budgets/monthly", {
    params: { month },
  });
  return res.data.data;
}

interface BudgetAlertBannerProps {
  month: string;
}

export function BudgetAlertBanner({ month }: BudgetAlertBannerProps) {
  const { data } = useQuery({
    queryKey: QUERY_KEYS.monthlyBudget(month),
    queryFn: () => fetchBudgetStatus(month),
    enabled: Boolean(month),
  });

  if (!data) return null;

  if (data.isOverBudget) {
    return (
      <AlertBanner
        variant="danger"
        message={`You've exceeded your monthly budget of ${formatCAD(data.totalBudget)}. Total spent: ${formatCAD(data.totalActual)}.`}
      />
    );
  }

  if (data.isNearBudget) {
    return (
      <AlertBanner
        variant="warning"
        message={`You're approaching your monthly budget limit. Spent ${formatCAD(data.totalActual)} of ${formatCAD(data.totalBudget)} (${Math.round(data.utilizationPct)}%).`}
      />
    );
  }

  return null;
}
