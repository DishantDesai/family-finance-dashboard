import type { ResolvedConfig } from "./config.js";

/* Response shapes the tools and CLI rely on (kept local so this package depends on HTTP only). */

export interface Column {
  id: string;
  name: string;
  category: "triage" | "discussion" | "todo" | "active" | "done" | "parked";
}

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string;
  columns: Column[];
  itemCount?: number;
}

export type Priority = "P0" | "P1" | "P2" | "P3";

export interface Item {
  id: string;
  ref: string;
  number: number;
  title: string;
  summary: string;
  status: string;
  priority: Priority;
  tags: string[];
  dependsOn: number[];
  codeRefs: string[];
  openQuestions: number;
  lastActivityAt: string;
  waitingOn?: number[];
}

export interface Actor {
  kind: "user" | "agent" | "git" | "system";
  name?: string;
}

export type TimelineEvent = { id: string; itemRef: string; actor: Actor; createdAt: string } & (
  | { type: "created" }
  | { type: "status_changed"; from: string; to: string }
  | { type: "edited"; fields: string[] }
  | { type: "decision"; decision: string; rationale: string; rejected: string[] }
  | { type: "session_note"; summary: string; next: string }
  | { type: "question"; question: string; resolution: string | null; resolvedAt: string | null }
  | { type: "comment"; text: string }
  | { type: "commit"; sha: string; message: string; branch: string | null }
);

export interface ItemDetail extends Item {
  timeline: TimelineEvent[];
}

export interface Brief {
  project: { key: string; name: string };
  counts: { status: string; name: string; count: number }[];
  active: (Item & { lastSessionNote: TimelineEvent | null })[];
  discussion: Item[];
  openQuestions: TimelineEvent[];
  stale: Item[];
  recentSessions: TimelineEvent[];
  nextUp: Item[];
  blocked: (Item & { waitingOn: number[] })[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class ProjectboardClient {
  constructor(private readonly cfg: Pick<ResolvedConfig, "apiUrl" | "apiKey">) {}

  async request<T>(method: string, path: string, body?: unknown, timeoutMs = 10_000): Promise<T> {
    if (!this.cfg.apiKey) {
      throw new ApiError(401, "No API key configured. Run `projectboard config --key <key>` or set PROJECTBOARD_API_KEY.");
    }
    let res: Response;
    try {
      res = await fetch(`${this.cfg.apiUrl}/v1${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.cfg.apiKey}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new ApiError(0, `Cannot reach Projectboard at ${this.cfg.apiUrl} (${err instanceof Error ? err.message : String(err)})`);
    }
    const json = (await res.json().catch(() => ({}))) as { data?: T; error?: { message?: string } };
    if (!res.ok) throw new ApiError(res.status, json.error?.message ?? `HTTP ${res.status}`);
    return json.data as T;
  }

  listProjects = () => this.request<Project[]>("GET", "/projects");
  getProject = (key: string) => this.request<Project>("GET", `/projects/${key}`);
  createProject = (body: { key: string; name: string; description?: string }) =>
    this.request<Project>("POST", "/projects", body);
  brief = (key: string, timeoutMs?: number) =>
    this.request<Brief>("GET", `/projects/${key}/brief`, undefined, timeoutMs);
  nextUp = (key: string) => this.request<{ ready: Item[]; blocked: Item[] }>("GET", `/projects/${key}/next`);
  listItems = (key: string, query: Record<string, string | undefined>, timeoutMs?: number) => {
    const qs = new URLSearchParams(
      Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])),
    ).toString();
    return this.request<Item[]>("GET", `/projects/${key}/items${qs ? `?${qs}` : ""}`, undefined, timeoutMs);
  };
  getItem = (key: string, ref: string) => this.request<ItemDetail>("GET", `/projects/${key}/items/${ref}`);
  createItem = (key: string, body: Record<string, unknown>) =>
    this.request<Item>("POST", `/projects/${key}/items`, body);
  updateItem = (key: string, ref: string, body: Record<string, unknown>) =>
    this.request<Item>("PATCH", `/projects/${key}/items/${ref}`, body);
  addEvent = (key: string, ref: string, body: Record<string, unknown>) =>
    this.request<TimelineEvent>("POST", `/projects/${key}/items/${ref}/events`, body);
  resolveQuestion = (key: string, eventId: string, body: Record<string, unknown>) =>
    this.request<TimelineEvent>("POST", `/projects/${key}/questions/${eventId}/resolve`, body);
  linkCommit = (key: string, body: { sha: string; message: string; branch: string | null }, timeoutMs?: number) =>
    this.request<{ linked: string[] }>("POST", `/projects/${key}/commits`, body, timeoutMs);
}
