# Projectboard

A project board that AI agents keep up to date. Each project has a Kanban board. Each item has an
**append-only timeline** of decisions (with the rejected alternatives), session hand-offs, open
questions, comments and linked commits. An MCP server lets any MCP client (Claude Code, Claude
Desktop, …) read and update the board as it works. A session-start hook gives the agent a brief, so
it knows where you left off.

The three packages are independent: none imports another, and they talk over HTTP. Each can move to
its own repo.

| Package   | What                                                                  | Port |
|-----------|-----------------------------------------------------------------------|------|
| `server/` | REST API: Hono + MongoDB + Zod. Workspaces, hashed API keys           | 4100 |
| `mcp/`    | MCP server (stdio) + `projectboard` CLI                                | —    |
| `web/`    | Board UI: React 19, Tailwind v4, dnd-kit, React Query, Motion          | 5174 |

## Concepts

- **Workspace**: the tenant. An API key belongs to one workspace, and every query is scoped to it.
- **Project**: key (`FFD`), name, colour, and its own **columns**. Each column maps to a fixed
  *category* (`triage | discussion | todo | active | done | parked`). This lets the brief, the
  staleness check and "next up" work whatever the columns are called.
- **Item**: `KEY-n` (per-project sequence), title, markdown summary, status, priority P0–P3, tags,
  `dependsOn` (item numbers), `codeRefs` (paths), fractional `rank` for ordering within a column.
- **Event**: append-only: `created`, `status_changed`, `edited`, `decision`, `session_note`,
  `question` (resolvable), `comment`, `commit`. Each event records its actor (`user | agent | git`).
- **Brief**: what's in progress (with its last hand-off), open questions, items in discussion,
  stale work (14+ days idle), items ready next (all dependencies done), and blocked items.

## Setup

```bash
# 1. API
cd server && cp .env.example .env    # set MONGODB_URI; MONGODB_DB picks the database
npm install && npm run create-key -- --workspace Personal --name laptop   # prints a pb_… key once
npm run dev

# 2. CLI / MCP
cd ../mcp && npm install && npm run build
node dist/cli.js config --url http://localhost:4100 --key pb_…   # → ~/.config/projectboard/config.json (0600)

# 3. Web
cd ../web && npm install && npm run dev   # open http://localhost:5174 and paste the key
```

### Connect a repo

```bash
cd /path/to/any/repo
node /path/to/projectboard/mcp/dist/cli.js init --project APP --name "My app" --create   # writes .projectboard.json
node /path/to/projectboard/mcp/dist/cli.js install-git-hook    # commits mentioning APP-12 land on APP-12
```

`.projectboard.json` holds only the project key, so it's safe to commit. The secret stays in
`~/.config/projectboard/config.json`, or in env vars.

### Add the MCP server to Claude

Register it once for all repos. The project comes from each repo's `.projectboard.json`:

```bash
claude mcp add projectboard --scope user -- node /path/to/projectboard/mcp/dist/cli.js mcp
```

Any other MCP client works the same way: command `node …/dist/cli.js mcp`. Optional env:
`PROJECTBOARD_API_URL`, `PROJECTBOARD_API_KEY`, `PROJECTBOARD_PROJECT`, `PROJECTBOARD_ACTOR`.

Session brief: add a `SessionStart` hook running `node …/dist/cli.js brief --hook`. It times out
after 4s and prints nothing when the repo has no board, so it is safe to set globally.

### MCP tools

`projectboard_brief`, `_list_projects`, `_create_project`, `_list_items`, `_get_item`, `_capture`,
`_update_item`, `_move`, `_log_decision`, `_session_note`, `_ask_question`, `_resolve_question`,
`_comment`, `_next_up`.

## API

All routes are under `/v1` and need `Authorization: Bearer pb_…`.

```
GET    /whoami
GET    /projects                       POST /projects
GET    /projects/:key                  PATCH /projects/:key      DELETE /projects/:key?confirm=KEY
GET    /projects/:key/brief            GET  /projects/:key/next  GET /projects/:key/activity
GET    /projects/:key/items?status&priority&tag&q
POST   /projects/:key/items
GET    /projects/:key/items/:ref       PATCH /projects/:key/items/:ref   DELETE …
POST   /projects/:key/items/:ref/events          (decision | session_note | question | comment)
POST   /projects/:key/questions/:eventId/resolve
POST   /projects/:key/commits                    (links KEY-n mentions; idempotent per sha)
```

`server/src/app.ts` exports a runtime-agnostic Hono app. `index.ts` serves it on Node, and a
Lambda or edge adapter can wrap the same export.
