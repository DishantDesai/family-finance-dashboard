import { apiClient } from "@/lib/api/client";
import type { DashboardSummary, BestMonthResult } from "../types/dashboard.types";

export async function getDashboardSummary(month: string): Promise<DashboardSummary> {
  const res = await apiClient.get<{ data: DashboardSummary }>("/dashboard/summary", {
    params: { month },
  });
  return res.data.data;
}

export async function getBestMonth(month: string): Promise<BestMonthResult> {
  const res = await apiClient.get<{ data: BestMonthResult }>("/dashboard/best-month", {
    params: { month },
  });
  return res.data.data;
}
