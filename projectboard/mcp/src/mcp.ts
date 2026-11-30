import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ProjectboardClient } from "./client.js";
import { resolveConfig } from "./config.js";
import { itemLine, renderBrief, renderItem } from "./format.js";

const VERSION = "0.1.0";

const INSTRUCTIONS = `Projectboard is the durable memory for project work: what is planned, in progress, decided and still open.
- At the start of work on a project, read the brief (projectboard_brief) unless it is already in context.
- When the user floats a new idea or request that will not be done right now, capture it (projectboard_capture) instead of letting it sit in chat.
- When a choice is made between options, log it with the rejected options and the reason (projectboard_log_decision).
- Move items as work starts and finishes (projectboard_move).
- Before ending a session in which you worked on an item, leave a session note: what changed and what comes next (projectboard_session_note).
- Record unresolved questions with projectboard_ask_question; resolve them when answered.
Items are referenced as KEY-number, e.g. APP-12. The project defaults to the one configured for the current repo.`;

const priority = z.enum(["P0", "P1", "P2", "P3"]);

export async function runMcpServer() {
  const cfg = resolveConfig();
  const api = new ProjectboardClient(cfg);
  const actor = { kind: "agent" as const, name: cfg.actorName };

  const server = new McpServer({ name: "projectboard", version: VERSION }, { instructions: INSTRUCTIONS });

  const projectArg = z
    .string()
    .optional()
    .describe(`Project key. Defaults to ${cfg.project ?? "the repo's .projectboard.json project"}.`);

  const keyOf = (project?: string) => {
    const key = (project ?? cfg.project)?.toUpperCase();
    if (!key) throw new Error("No project given and no .projectboard.json found. Pass `project`, or run `projectboard init --project KEY` in the repo.");
    return key;
  };

  const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
  const guard =
    <A>(fn: (args: A) => Promise<string>) =>
    async (args: A) => {
      try {
        return text(await fn(args));
      } catch (err) {
        return { ...text(err instanceof Error ? err.message : String(err)), isError: true };
      }
    };

  server.registerTool(
    "projectboard_brief",
    {
      title: "Project brief",
      description:
        "Where the project stands: in-progress items with their last session note, open questions, items in discussion, stale work, what is ready to start next and what is blocked.",
      inputSchema: { project: projectArg },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ project }) => renderBrief(await api.brief(keyOf(project)))),
  );

  server.registerTool(
    "projectboard_list_projects",
    {
      title: "List projects",
      description: "All projects in the workspace, with their keys, columns and item counts.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    guard(async () => {
      const list = await api.listProjects();
      if (!list.length) return "No projects yet.";
      return list
        .map((p) => `- ${p.key} — ${p.name} (${p.itemCount ?? 0} items) · columns: ${p.columns.map((c) => c.id).join(", ")}`)
        .join("\n");
    }),
  );

  server.registerTool(
    "projectboard_create_project",
    {
      title: "Create project",
      description: "Create a new project board with the default columns (idea, discussion, planned, in_progress, done, parked).",
      inputSchema: {
        key: z.string().describe("Short uppercase key used in item refs, e.g. APP"),
        name: z.string(),
        description: z.string().optional(),
      },
    },
    guard(async (args) => {
      const p = await api.createProject(args);
      return `Created ${p.key} — ${p.name}. Columns: ${p.columns.map((c) => c.id).join(", ")}`;
    }),
  );

  server.registerTool(
    "projectboard_list_items",
    {
      title: "List items",
      description: "Search or filter a project's items. Returns one line per item.",
      inputSchema: {
        project: projectArg,
        status: z.string().optional().describe("Column id, e.g. in_progress"),
        priority: priority.optional(),
        tag: z.string().optional(),
        query: z.string().optional().describe("Text to match in title or description"),
      },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ project, status, priority: p, tag, query }) => {
      const list = await api.listItems(keyOf(project), { status, priority: p, tag, q: query });
      return list.length ? list.map(itemLine).join("\n") : "No matching items.";
    }),
  );

  server.registerTool(
    "projectboard_get_item",
    {
      title: "Get item",
      description: "Full item: description, dependencies, code references and its timeline of decisions, session notes, questions and commits.",
      inputSchema: { project: projectArg, ref: z.string().describe("Item ref like APP-12, or just 12") },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ project, ref }) => renderItem(await api.getItem(keyOf(project), ref))),
  );

  server.registerTool(
    "projectboard_capture",
    {
      title: "Capture item",
      description:
        "Add a new item (feature, idea, bug, task). Use it as soon as the user raises something that will not be done right now, so it is not lost in chat.",
      inputSchema: {
        project: projectArg,
        title: z.string(),
        summary: z.string().optional().describe("Markdown: what and why, acceptance criteria, context"),
        status: z.string().optional().describe("Column id; defaults to the first column (usually idea)"),
        priority: priority.optional(),
        tags: z.array(z.string()).optional(),
        dependsOn: z.array(z.number().int()).optional().describe("Item numbers this depends on"),
        codeRefs: z.array(z.string()).optional().describe("Relevant file paths"),
      },
    },
    guard(async ({ project, ...body }) => {
      const item = await api.createItem(keyOf(project), { ...body, actor });
      return `Captured ${item.ref}: ${item.title} [${item.status}, ${item.priority}]`;
    }),
  );

  server.registerTool(
    "projectboard_update_item",
    {
      title: "Update item",
      description: "Edit an item's fields. Only the fields given change. Arrays replace the existing value.",
      inputSchema: {
        project: projectArg,
        ref: z.string(),
        title: z.string().optional(),
        summary: z.string().optional(),
        priority: priority.optional(),
        tags: z.array(z.string()).optional(),
        dependsOn: z.array(z.number().int()).optional(),
        codeRefs: z.array(z.string()).optional(),
      },
    },
    guard(async ({ project, ref, ...body }) => {
      const item = await api.updateItem(keyOf(project), ref, { ...body, actor });
      return `Updated ${item.ref}.\n${itemLine(item)}`;
    }),
  );

  server.registerTool(
    "projectboard_move",
    {
      title: "Move item",
      description: "Change an item's status (column), e.g. to in_progress when work starts or done when it ships.",
      inputSchema: { project: projectArg, ref: z.string(), status: z.string().describe("Target column id") },
    },
    guard(async ({ project, ref, status }) => {
      const item = await api.updateItem(keyOf(project), ref, { status, actor });
      return `${item.ref} is now ${item.status}.`;
    }),
  );

  server.registerTool(
    "projectboard_log_decision",
    {
      title: "Log decision",
      description:
        "Record a decision on an item: what was chosen, why, and which alternatives were rejected. This is what lets a later session understand why the work looks the way it does.",
      inputSchema: {
        project: projectArg,
        ref: z.string(),
        decision: z.string(),
        rationale: z.string().optional(),
        rejected: z.array(z.string()).optional().describe("Alternatives considered and not chosen"),
      },
    },
    guard(async ({ project, ref, ...body }) => {
      await api.addEvent(keyOf(project), ref, { type: "decision", ...body, actor });
      return `Decision logged on ${ref}.`;
    }),
  );

  server.registerTool(
    "projectboard_session_note",
    {
      title: "Session note",
      description:
        "Hand-off note for the next session: what was done on this item and what comes next. Leave one before finishing work on an item.",
      inputSchema: {
        project: projectArg,
        ref: z.string(),
        summary: z.string().describe("What changed in this session"),
        next: z.string().optional().describe("The next concrete step"),
      },
    },
    guard(async ({ project, ref, ...body }) => {
      await api.addEvent(keyOf(project), ref, { type: "session_note", ...body, actor });
      return `Session note saved on ${ref}.`;
    }),
  );

  server.registerTool(
    "projectboard_ask_question",
    {
      title: "Ask question",
      description: "Record an open question on an item that needs an answer before or during the work.",
      inputSchema: { project: projectArg, ref: z.string(), question: z.string() },
    },
    guard(async ({ project, ref, question }) => {
      const e = await api.addEvent(keyOf(project), ref, { type: "question", question, actor });
      return `Question recorded on ${ref} (id ${e.id}).`;
    }),
  );

  server.registerTool(
    "projectboard_resolve_question",
    {
      title: "Resolve question",
      description: "Answer an open question. The id comes from the brief or from projectboard_get_item.",
      inputSchema: { project: projectArg, questionId: z.string(), resolution: z.string() },
    },
    guard(async ({ project, questionId, resolution }) => {
      const e = await api.resolveQuestion(keyOf(project), questionId, { resolution, actor });
      return `Resolved question on ${e.itemRef}.`;
    }),
  );

  server.registerTool(
    "projectboard_comment",
    {
      title: "Comment",
      description: "Add a free-form note to an item's timeline (context, findings, links).",
      inputSchema: { project: projectArg, ref: z.string(), text: z.string() },
    },
    guard(async ({ project, ref, text: body }) => {
      await api.addEvent(keyOf(project), ref, { type: "comment", text: body, actor });
      return `Comment added to ${ref}.`;
    }),
  );

  server.registerTool(
    "projectboard_next_up",
    {
      title: "Next up",
      description:
        "Planned items whose dependencies are all done, ordered by priority then board position, plus what is blocked and on what.",
      inputSchema: { project: projectArg },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ project }) => {
      const { ready, blocked } = await api.nextUp(keyOf(project));
      return [
        "## Ready",
        ...(ready.length ? ready.map(itemLine) : ["- nothing planned is ready"]),
        "",
        "## Blocked",
        ...(blocked.length ? blocked.map(itemLine) : ["- nothing blocked"]),
      ].join("\n");
    }),
  );

  await server.connect(new StdioServerTransport());
}
