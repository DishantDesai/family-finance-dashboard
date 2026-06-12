import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getAccountSummary } from "@/features/expenses/api/accounts.api";
import type { SummaryParams } from "@/features/expenses/api/accounts.api";

export function useAccountSummary(id: string | null, params: SummaryParams = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.accountSummary(id ?? "", "month" in params ? params.month : "months" in params ? params.months : undefined),
    queryFn: () => getAccountSummary(id!, params),
    enabled: Boolean(id),
  });
}
