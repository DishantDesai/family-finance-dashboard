import type { Brief, Item, ItemDetail, ItemPatch, NewEvent, Project, TimelineEvent } from "./types";

export interface Connection {
  apiUrl: string;
  apiKey: string;
}

const STORAGE_KEY = "projectboard.connection";

export function loadConnection(): Connection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Connection>;
    return parsed.apiUrl && parsed.apiKey ? { apiUrl: parsed.apiUrl, apiKey: parsed.apiKey } : null;
  } catch {
    return null;
  }
}

export function saveConnection(c: Connection) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
}

export function clearConnection() {
  localStorage.removeItem(STORAGE_KEY);
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const ACTOR = { kind: "user" as const };

export function createApi({ apiUrl, apiKey }: Connection) {
  const base = apiUrl.replace(/\/+$/, "");

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${base}/v1${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, `Can't reach the API at ${base}`);
    }
    const json = (await res.json().catch(() => ({}))) as { data?: T; error?: { message?: string } };
    if (!res.ok) throw new ApiError(res.status, json.error?.message ?? `Request failed (${res.status})`);
    return json.data as T;
  }

  return {
    whoami: () => request<{ workspaceId: string }>("GET", "/whoami"),
    listProjects: () => request<Project[]>("GET", "/projects"),
    createProject: (body: { key: string; name: string; description?: string; color?: string }) =>
      request<Project>("POST", "/projects", body),
    updateProject: (key: string, body: Partial<Pick<Project, "name" | "description" | "color" | "columns" | "archived">>) =>
      request<Project>("PATCH", `/projects/${key}`, body),
    brief: (key: string) => request<Brief>("GET", `/projects/${key}/brief`),
    listItems: (key: string) => request<Item[]>("GET", `/projects/${key}/items?limit=500`),
    getItem: (key: string, n: number) => request<ItemDetail>("GET", `/projects/${key}/items/${n}`),
    createItem: (key: string, body: ItemPatch & { title: string }) =>
      request<Item>("POST", `/projects/${key}/items`, { ...body, actor: ACTOR }),
    updateItem: (key: string, n: number, body: ItemPatch) =>
      request<Item>("PATCH", `/projects/${key}/items/${n}`, { ...body, actor: ACTOR }),
    deleteItem: (key: string, n: number) => request<{ deleted: string }>("DELETE", `/projects/${key}/items/${n}`),
    addEvent: (key: string, n: number, body: NewEvent) =>
      request<TimelineEvent>("POST", `/projects/${key}/items/${n}/events`, { ...body, actor: ACTOR }),
    resolveQuestion: (key: string, eventId: string, resolution: string) =>
      request<TimelineEvent>("POST", `/projects/${key}/questions/${eventId}/resolve`, { resolution, actor: ACTOR }),
    activity: (key: string) => request<TimelineEvent[]>("GET", `/projects/${key}/activity?limit=60`),
  };
}

export type Api = ReturnType<typeof createApi>;
