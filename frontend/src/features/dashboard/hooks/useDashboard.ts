import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getDashboardSummary, getBestMonth } from "../api/dashboard.api";

export function useDashboard(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.dashboard(month),
    queryFn: () => getDashboardSummary(month),
    enabled: Boolean(month),
  });
}

export function useBestMonth(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.bestMonth(month),
    queryFn: () => getBestMonth(month),
    enabled: Boolean(month),
  });
}
