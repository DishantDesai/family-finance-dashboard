import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getDashboardSummary } from "../api/dashboard.api";

export function useDashboard(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.dashboard(month),
    queryFn: () => getDashboardSummary(month),
    enabled: Boolean(month),
  });
}
