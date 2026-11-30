import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import {
  createSubscription,
  deleteSubscription,
  dismissSubscriptionCandidate,
  getSubscriptionCandidates,
  getSubscriptions,
  restoreDismissedCandidates,
  updateSubscription,
} from "../api/subscriptions.api";
import type { SubscriptionCandidate, SubscriptionInput } from "../types/subscription.types";

export function useSubscriptions() {
  return useQuery({
    queryKey: QUERY_KEYS.subscriptions(),
    queryFn: getSubscriptions,
  });
}

export function useSubscriptionCandidates() {
  return useQuery({
    queryKey: QUERY_KEYS.subscriptionCandidates(),
    queryFn: getSubscriptionCandidates,
    staleTime: 60_000,
  });
}

export function useSubscriptionMutations() {
  const queryClient = useQueryClient();
  const candidatesKey = QUERY_KEYS.subscriptionCandidates();

  const invalidateAll = () =>
    queryClient.invalidateQueries({ queryKey: ["subscriptions"] });

  // Pulling a suggestion out of the list the instant it's acted on keeps "Add" and "Dismiss"
  // feeling immediate; the refetch on settle reconciles with what the server decided.
  const hideCandidate = async (detectionKey: string) => {
    await queryClient.cancelQueries({ queryKey: candidatesKey });
    const previous = queryClient.getQueryData<SubscriptionCandidate[]>(candidatesKey);
    queryClient.setQueryData<SubscriptionCandidate[]>(candidatesKey, (old) =>
      old?.filter((c) => c.detectionKey !== detectionKey),
    );
    return { previous };
  };

  const createMutation = useMutation({
    mutationFn: (input: SubscriptionInput) => createSubscription(input),
    onMutate: (input) => (input.detectionKey ? hideCandidate(input.detectionKey) : undefined),
    onError: (_err, _input, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(candidatesKey, ctx.previous);
    },
    onSettled: invalidateAll,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<SubscriptionInput> }) =>
      updateSubscription(id, input),
    onSettled: invalidateAll,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSubscription(id),
    onSettled: invalidateAll,
  });

  const dismissMutation = useMutation({
    mutationFn: (detectionKey: string) => dismissSubscriptionCandidate(detectionKey),
    onMutate: hideCandidate,
    onError: (_err, _key, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(candidatesKey, ctx.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: candidatesKey }),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreDismissedCandidates,
    onSettled: () => queryClient.invalidateQueries({ queryKey: candidatesKey }),
  });

  return { createMutation, updateMutation, deleteMutation, dismissMutation, restoreMutation };
}
