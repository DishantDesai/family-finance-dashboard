// One-off: seeds Projectboard with this repo's roadmap (docs/FEATURE_SPEC.md → project FFD) and the
// Projectboard product backlog (project PB). Reads the API url/key from ~/.config/projectboard/config.json.
//   node scripts/seed-projectboard.mjs
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const cfg = JSON.parse(readFileSync(join(homedir(), ".config/projectboard/config.json"), "utf8"));
const actor = { kind: "agent", name: "Claude" };

async function api(method, path, body) {
  const res = await fetch(`${cfg.apiUrl}/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify({ ...body, actor }) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${json.error?.message}`);
  return json.data;
}

async function ensureProject(key, name, description, color) {
  const existing = (await api("GET", "/projects")).find((p) => p.key === key);
  if (existing?.itemCount) {
    console.log(`${key} already has ${existing.itemCount} items — skipping`);
    return false;
  }
  if (!existing) await api("POST", "/projects", { key, name, description, color });
  return true;
}

/* ------------------------------ FFD from spec ------------------------------ */

function parseSpec(md) {
  const items = [];
  let phase = null;
  let current = null;
  let flagged = false;
  for (const line of md.split("\n")) {
    const ph = /^## Phase (\d+) — (.+)$/.exec(line);
    if (ph) { phase = Number(ph[1]); flagged = false; current = null; continue; }
    if (/^## Flagged/.test(line)) { flagged = true; current = null; continue; }
    const h = /^### (\[x\] )?(\d+)\. (.+)$/.exec(line);
    if (h) {
      current = { number: Number(h[2]), done: Boolean(h[1]), title: h[3].trim(), phase, body: [] };
      items.push(current);
      continue;
    }
    if (flagged) {
      const f = /^- (.+?)(?: \((.+)\))?$/.exec(line);
      if (f) items.push({ number: null, done: false, flagged: true, title: f[1].trim(), body: f[2] ? [f[2]] : [], phase: null });
      continue;
    }
    if (line.startsWith("## ") || line === "---") { current = null; continue; }
    current?.body.push(line);
  }
  return items;
}

const PHASE_NAMES = { 0: "foundation", 1: "quick-win", 2: "widget", 3: "module", 4: "output", 5: "polish" };
const DEPENDS = { 8: [1], 9: [1], 10: [1], 11: [1], 13: [12], 15: [14], 16: [12], 21: [2] };
const PRIORITY = { 12: "P2", 14: "P2", 15: "P2", 19: "P2", 21: "P3" };

async function seedFfd() {
  const fresh = await ensureProject(
    "FFD",
    "Family Finance Dashboard",
    "React + Lambda + MongoDB personal finance dashboard with AI insights.",
    "#10b981",
  );
  if (!fresh) return;

  const spec = parseSpec(readFileSync(new URL("../docs/FEATURE_SPEC.md", import.meta.url), "utf8"));
  const numbered = spec.filter((i) => i.number !== null).sort((a, b) => a.number - b.number);
  // Create in spec order so FFD-n matches spec item n.
  for (const [idx, it] of numbered.entries()) {
    if (it.number !== idx + 1) throw new Error(`Spec numbering gap at ${it.number}`);
    const created = await api("POST", "/projects/FFD/items", {
      title: it.title,
      summary: it.body.join("\n").trim(),
      status: it.done ? "done" : "planned",
      priority: it.done ? "P2" : (PRIORITY[it.number] ?? "P3"),
      tags: [`phase-${it.phase}`, PHASE_NAMES[it.phase]].filter(Boolean),
      dependsOn: DEPENDS[it.number] ?? [],
    });
    if (created.number !== it.number) throw new Error(`Expected FFD-${it.number}, got ${created.ref}`);
  }
  for (const it of spec.filter((i) => i.flagged)) {
    await api("POST", "/projects/FFD/items", {
      title: it.title,
      summary: it.body.join("\n"),
      status: "parked",
      priority: "P3",
      tags: ["monetization"],
    });
  }

  // Today's work on statement import (FFD-22).
  await api("POST", "/projects/FFD/items/22/events", {
    type: "session_note",
    summary:
      "Import review table: amount is now editable per row (validated > 0, rounded to cents server-side via rowUpdateSchema.amount); columns are resizable by drag/keyboard with widths persisted in localStorage (useResizableColumns hook). Added Cancel import on the Import page: confirm dialog → DELETE /imports/:id → back to upload.",
    next: "Browser-verify the amount edit and column resize. Fix the 3 pre-existing PaymentAccount type errors (FFD bug item).",
  });
  await api("POST", "/projects/FFD/items/22/events", {
    type: "decision",
    decision: "Cancel import deletes the batch rather than marking it cancelled",
    rationale: "An uncommitted batch has created no transactions, so there is nothing to keep; the delete endpoint already existed.",
    rejected: ["Soft-cancel status on ImportBatch"],
  });
  await api("POST", "/projects/FFD/items/22/events", {
    type: "question",
    question: "Should committed imports be undoable (delete the expenses/income they created)?",
  });
  await api("PATCH", "/projects/FFD/items/22", {
    codeRefs: [
      "backend/src/handlers/imports.ts",
      "backend/src/models/ImportBatch.ts",
      "backend/src/utils/importParsing.ts",
      "frontend/src/features/imports/",
    ],
  });

  await api("POST", "/projects/FFD/items", {
    title: "Fix PaymentAccount type errors in expense & income forms",
    summary:
      "`tsc -b` fails: `PaymentAccount | null` is passed where an account id string is expected.\n\n- frontend/src/features/expenses/components/organisms/TransactionForm.tsx:380\n- frontend/src/features/income/components/organisms/IncomeForm.tsx:45\n- frontend/src/features/income/Income.page.tsx:84\n\nLikely the API now populates `accountId`; map to `_id` (the import table's `idOf()` helper does this).",
    status: "planned",
    priority: "P1",
    tags: ["bug", "typescript"],
    codeRefs: [
      "frontend/src/features/expenses/components/organisms/TransactionForm.tsx",
      "frontend/src/features/income/components/organisms/IncomeForm.tsx",
      "frontend/src/features/income/Income.page.tsx",
    ],
  });
  await api("POST", "/projects/FFD/items", {
    title: "Free-trial ending reminders (WhatsApp / Telegram)",
    summary: "Alert when a subscription's free trial ends in under 7 days. Planned earlier, not built.",
    status: "idea",
    priority: "P2",
    tags: ["notifications"],
  });
  console.log("Seeded FFD");
}

/* ------------------------- PB: the product itself -------------------------- */

async function seedPb() {
  const fresh = await ensureProject(
    "PB",
    "Projectboard",
    "Generic project board with an append-only timeline and an MCP server so AI agents keep it current. Goal: subscription SaaS.",
    "#6366f1",
  );
  if (!fresh) return;

  const mvp = await api("POST", "/projects/PB/items", {
    title: "MVP: API + MCP server/CLI + web board",
    summary:
      "- server/: Hono + MongoDB, workspaces + hashed API keys, per-project configurable columns mapped to fixed categories, append-only events (decision, session_note, question, comment, commit, status/edit).\n- mcp/: stdio MCP server (14 tools) + CLI (brief, commit hook, init, config).\n- web/: Kanban board with drag/drop, pulse bar from the brief, item drawer with timeline and composer.",
    status: "done",
    priority: "P1",
    tags: ["mvp"],
    codeRefs: ["projectboard/server", "projectboard/mcp", "projectboard/web"],
  });
  await api("POST", `/projects/PB/items/${mvp.number}/events`, {
    type: "decision",
    decision: "One events collection, append-only, instead of editable markdown files per feature",
    rationale: "Files scatter and get overwritten; an event log keeps full history, is queryable, and scales to many projects.",
    rejected: ["roadmap/*.md files in each repo", "Single FEATURE_SPEC.md"],
  });
  await api("POST", `/projects/PB/items/${mvp.number}/events`, {
    type: "decision",
    decision: "MCP and web talk to the API over HTTP only; no shared code with any host app",
    rationale: "Keeps each package movable to its own repo and lets the MCP work with any Claude client against a hosted API later.",
    rejected: ["MCP reading MongoDB directly"],
  });

  const backlog = [
    ["User accounts & sign-in (replace raw API keys in the browser)", "planned", "P1", ["saas", "auth"], "Email magic link or OAuth; sessions for the web app; API keys stay for agents/CLI, created from a settings page."],
    ["Hosted deployment", "planned", "P1", ["saas", "infra"], "Deploy the Hono app (Lambda/Fly/Cloudflare) + static web. Needs auth first for anything public."],
    ["Billing & plans (Stripe subscriptions)", "idea", "P2", ["saas", "billing"], "Free tier (1 workspace, N projects), paid for unlimited projects/members/agents."],
    ["Workspace members & roles", "idea", "P2", ["saas"], "Invite teammates; owner/editor/viewer."],
    ["Extract projectboard/ into its own repository", "planned", "P2", ["infra"], "Packages are already independent; move with history (git filter-repo) and publish the MCP package to npm."],
    ["Publish MCP package to npm (npx @projectboard/mcp)", "idea", "P2", ["mcp", "distribution"], "So any user can `claude mcp add projectboard -- npx -y @projectboard/mcp mcp`."],
    ["Column editor in the web UI", "idea", "P2", ["web"], "API already supports custom columns + categories; add a settings panel."],
    ["Project activity feed page", "idea", "P3", ["web"], "GET /projects/:key/activity exists; a cross-item timeline view."],
    ["Light theme", "idea", "P3", ["web", "design"], "Tokens are already centralised in index.css."],
    ["Webhooks / Slack digest", "idea", "P3", ["integrations"], "Daily digest of the brief to Slack or email."],
  ];
  for (const [title, status, priority, tags, summary] of backlog) {
    await api("POST", "/projects/PB/items", { title, status, priority, tags, summary });
  }
  await api("POST", "/projects/PB/items", {
    title: "Pricing model",
    status: "discussion",
    priority: "P2",
    tags: ["saas", "billing"],
    summary: "Per-seat vs per-workspace vs usage (agent calls). Who is the buyer: solo devs using AI agents, or teams?",
  }).then((i) =>
    api("POST", `/projects/PB/items/${i.number}/events`, {
      type: "question",
      question: "Is the first customer a solo developer working with Claude, or a small team?",
    }),
  );
  console.log("Seeded PB");
}

await seedFfd();
await seedPb();
