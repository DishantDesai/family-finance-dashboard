import { apiClient } from "@/lib/api/client";
import type { AIInsight, InsightHistoryItem } from "../types/ai.types";

export async function generateInsight(month: string): Promise<AIInsight> {
  const res = await apiClient.post<{ data: AIInsight }>("/ai/insights", { month });
  return res.data.data;
}

export async function getInsightHistory(): Promise<InsightHistoryItem[]> {
  const res = await apiClient.get<{ data: InsightHistoryItem[] }>("/ai/insights");
  return res.data.data;
}

export async function getInsightByMonth(month: string): Promise<AIInsight | null> {
  const res = await apiClient.get<{ data: AIInsight | null }>(`/ai/insights/${month}`);
  return res.data.data;
}
