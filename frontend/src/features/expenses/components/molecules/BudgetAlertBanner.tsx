import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { AlertBanner } from "@/shared/molecules/AlertBanner/AlertBanner";
import { apiClient } from "@/lib/api/client";
import { formatCAD } from "@/lib/helpers/currency";

interface MonthlyCap {
  _id: string;
  totalBudget: number;
  notes?: string;
}

interface MonthlyTotalsResponse {
  grandTotal: number;
}

async function fetchMonthlyCap(): Promise<MonthlyCap | null> {
  const res = await apiClient.get<{ data: MonthlyCap | null }>(
    "/budgets/monthly"
  );
  return res.data.data;
}

async function fetchMonthlyTotals(month: string): Promise<MonthlyTotalsResponse> {
  const res = await apiClient.get<{ data: MonthlyTotalsResponse }>(
    "/expenses/monthly-totals",
    { params: { month } }
  );
  return res.data.data;
}

interface BudgetAlertBannerProps {
  month: string;
}

export function BudgetAlertBanner({ month }: BudgetAlertBannerProps) {
  const { data: cap } = useQuery({
    queryKey: QUERY_KEYS.monthlyBudget(),
    queryFn: fetchMonthlyCap,
  });
  const { data: totals } = useQuery({
    queryKey: QUERY_KEYS.expensesMonthlyTotals(month),
    queryFn: () => fetchMonthlyTotals(month),
    enabled: Boolean(month),
  });

  if (!cap || cap.totalBudget <= 0 || !totals) return null;

  const totalActual = totals.grandTotal ?? 0;
  const utilizationPct = (totalActual / cap.totalBudget) * 100;
  const isOverBudget = utilizationPct >= 100;
  const isNearBudget = utilizationPct >= 85 && utilizationPct < 100;

  if (isOverBudget) {
    return (
      <AlertBanner
        variant="danger"
        message={`You've exceeded your monthly budget of ${formatCAD(cap.totalBudget)}. Total spent: ${formatCAD(totalActual)}.`}
      />
    );
  }

  if (isNearBudget) {
    return (
      <AlertBanner
        variant="warning"
        message={`You're approaching your monthly budget limit. Spent ${formatCAD(totalActual)} of ${formatCAD(cap.totalBudget)} (${Math.round(utilizationPct)}%).`}
      />
    );
  }

  return null;
}
