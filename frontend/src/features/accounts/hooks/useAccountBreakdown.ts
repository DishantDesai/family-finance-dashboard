import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getAccountBreakdown } from "@/features/expenses/api/accounts.api";
import type { BreakdownParams } from "@/features/expenses/api/accounts.api";

export function useAccountBreakdown(id: string | null, params: BreakdownParams) {
  return useQuery({
    queryKey: QUERY_KEYS.accountBreakdown(id ?? "", params as Record<string, string>),
    queryFn: () => getAccountBreakdown(id!, params),
    enabled: Boolean(id),
  });
}
