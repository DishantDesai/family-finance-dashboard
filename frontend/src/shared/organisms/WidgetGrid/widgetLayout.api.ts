import { apiClient } from "@/lib/api/client";
import type { WidgetLayoutEntry } from "./types";

export async function getWidgetLayout(gridKey: string): Promise<WidgetLayoutEntry[] | null> {
  const res = await apiClient.get<{ data: WidgetLayoutEntry[] | null }>(
    `/widget-layout/${gridKey}`,
  );
  return res.data.data;
}

export async function saveWidgetLayout(
  gridKey: string,
  layout: WidgetLayoutEntry[],
): Promise<void> {
  await apiClient.put(`/widget-layout/${gridKey}`, { layout });
}

export async function resetWidgetLayoutOnServer(gridKey: string): Promise<void> {
  await apiClient.delete(`/widget-layout/${gridKey}`);
}
