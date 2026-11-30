import { createContext, use } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Api } from "../lib/api";
import type { Item, ItemPatch, NewEvent } from "../lib/types";

export const ApiContext = createContext<Api | null>(null);

export function useApi(): Api {
  const api = use(ApiContext);
  if (!api) throw new Error("useApi must be used inside <ApiContext>");
  return api;
}

export const qk = {
  projects: ["projects"] as const,
  items: (key: string) => ["items", key] as const,
  brief: (key: string) => ["brief", key] as const,
  item: (key: string, n: number) => ["item", key, n] as const,
};

export function useProjects() {
  const api = useApi();
  return useQuery({ queryKey: qk.projects, queryFn: api.listProjects });
}

export function useItems(key: string) {
  const api = useApi();
  return useQuery({ queryKey: qk.items(key), queryFn: () => api.listItems(key) });
}

export function useBrief(key: string) {
  const api = useApi();
  return useQuery({ queryKey: qk.brief(key), queryFn: () => api.brief(key) });
}

export function useItem(key: string, n: number | null) {
  const api = useApi();
  return useQuery({
    queryKey: qk.item(key, n ?? 0),
    queryFn: () => api.getItem(key, n ?? 0),
    enabled: n !== null,
  });
}

/** Anything that changes an item can change the brief and its timeline, so refresh all three. */
function useRefreshProject(key: string) {
  const qc = useQueryClient();
  return (n?: number) => {
    void qc.invalidateQueries({ queryKey: qk.items(key) });
    void qc.invalidateQueries({ queryKey: qk.brief(key) });
    void qc.invalidateQueries({ queryKey: qk.projects });
    if (n !== undefined) void qc.invalidateQueries({ queryKey: qk.item(key, n) });
  };
}

export function useCreateItem(key: string) {
  const api = useApi();
  const refresh = useRefreshProject(key);
  return useMutation({
    mutationFn: (body: ItemPatch & { title: string }) => api.createItem(key, body),
    onSuccess: () => refresh(),
  });
}

export function useUpdateItem(key: string) {
  const api = useApi();
  const qc = useQueryClient();
  const refresh = useRefreshProject(key);
  return useMutation({
    mutationFn: ({ n, patch }: { n: number; patch: ItemPatch }) => api.updateItem(key, n, patch),
    // Optimistic: the board re-renders instantly on drag/edit; rolled back if the server refuses.
    onMutate: async ({ n, patch }) => {
      await qc.cancelQueries({ queryKey: qk.items(key) });
      const previous = qc.getQueryData<Item[]>(qk.items(key));
      qc.setQueryData<Item[]>(qk.items(key), (list) =>
        list?.map((i) => (i.number === n ? { ...i, ...patch } : i)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(qk.items(key), ctx.previous);
    },
    onSettled: (_data, _err, { n }) => refresh(n),
  });
}

export function useDeleteItem(key: string) {
  const api = useApi();
  const refresh = useRefreshProject(key);
  return useMutation({
    mutationFn: (n: number) => api.deleteItem(key, n),
    onSuccess: () => refresh(),
  });
}

export function useAddEvent(key: string, n: number) {
  const api = useApi();
  const refresh = useRefreshProject(key);
  return useMutation({
    mutationFn: (body: NewEvent) => api.addEvent(key, n, body),
    onSuccess: () => refresh(n),
  });
}

export function useResolveQuestion(key: string, n: number) {
  const api = useApi();
  const refresh = useRefreshProject(key);
  return useMutation({
    mutationFn: ({ eventId, resolution }: { eventId: string; resolution: string }) =>
      api.resolveQuestion(key, eventId, resolution),
    onSuccess: () => refresh(n),
  });
}

export function useCreateProject() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createProject,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.projects }),
  });
}
