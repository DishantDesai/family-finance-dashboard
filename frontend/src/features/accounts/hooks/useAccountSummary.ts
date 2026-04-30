import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { getAccountSummary } from "@/features/expenses/api/accounts.api";

export function useAccountSummary(id: string | null, month?: string) {
  return useQuery({
    queryKey: QUERY_KEYS.accountSummary(id ?? "", month),
    queryFn: () => getAccountSummary(id!, month),
    enabled: Boolean(id),
  });
}
