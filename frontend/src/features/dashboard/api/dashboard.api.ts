import { apiClient } from "@/lib/api/client";
import type { DashboardSummary } from "../types/dashboard.types";

export async function getDashboardSummary(month: string): Promise<DashboardSummary> {
  const res = await apiClient.get<{ data: DashboardSummary }>("/dashboard/summary", {
    params: { month },
  });
  return res.data.data;
}
