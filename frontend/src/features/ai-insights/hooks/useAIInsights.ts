import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { generateInsight, getInsightHistory, getInsightByMonth } from "../api/ai.api";

export function useAIInsightHistory() {
  return useQuery({
    queryKey: QUERY_KEYS.aiInsightHistory(),
    queryFn: getInsightHistory,
  });
}

export function useAIInsight(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.aiInsight(month),
    queryFn: () => getInsightByMonth(month),
    enabled: Boolean(month),
  });
}

export function useGenerateInsight() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (month: string) => generateInsight(month),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.aiInsightHistory() });
      queryClient.setQueryData(QUERY_KEYS.aiInsight(data.month), data);
    },
  });
}
