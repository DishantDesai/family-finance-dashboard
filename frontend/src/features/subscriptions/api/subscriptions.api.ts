import { apiClient } from "@/lib/api/client";
import type {
  Subscription,
  SubscriptionCandidate,
  SubscriptionInput,
} from "../types/subscription.types";

export async function getSubscriptions(): Promise<Subscription[]> {
  const res = await apiClient.get<{ data: Subscription[] }>("/subscriptions");
  return res.data.data;
}

export async function createSubscription(input: SubscriptionInput): Promise<Subscription> {
  const res = await apiClient.post<{ data: Subscription }>("/subscriptions", input);
  return res.data.data;
}

export async function updateSubscription(
  id: string,
  input: Partial<SubscriptionInput>,
): Promise<Subscription> {
  const res = await apiClient.put<{ data: Subscription }>(`/subscriptions/${id}`, input);
  return res.data.data;
}

export async function deleteSubscription(id: string): Promise<void> {
  await apiClient.delete(`/subscriptions/${id}`);
}

export async function getSubscriptionCandidates(): Promise<SubscriptionCandidate[]> {
  const res = await apiClient.get<{ data: SubscriptionCandidate[] }>("/subscriptions/candidates");
  return res.data.data;
}

export async function dismissSubscriptionCandidate(detectionKey: string): Promise<void> {
  await apiClient.post("/subscriptions/candidates/dismiss", { detectionKey });
}

export async function restoreDismissedCandidates(): Promise<{ restored: number }> {
  const res = await apiClient.delete<{ data: { restored: number } }>(
    "/subscriptions/candidates/dismissed",
  );
  return res.data.data;
}
