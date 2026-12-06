#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ProjectboardClient } from "./client.js";
import { REPO_CONFIG_FILE, findRepoConfig, resolveConfig, userConfigPath, writeUserConfig } from "./config.js";
import { renderBrief } from "./format.js";
import { runMcpServer } from "./mcp.js";

const HELP = `projectboard — CLI + MCP server for Projectboard

Usage:
  projectboard mcp                         Run the MCP server on stdio (for any MCP client)
  projectboard brief [--project KEY] [--hook]
                                           Print the project brief. --hook never fails and stays
                                           silent if unconfigured (for session-start hooks)
  projectboard commit [--project KEY]      Link the latest git commit to the items it mentions
  projectboard init --project KEY [--name NAME] [--create]
                                           Write ${REPO_CONFIG_FILE} here (and create the project)
  projectboard config [--url URL] [--key KEY]
                                           Save or show API settings (${userConfigPath()})
  projectboard commit-msg FILE [SOURCE]    Start the commit message in FILE with its item ref
                                           ("KEY-12: …"), for the prepare-commit-msg hook
  projectboard install-git-hook            Add git hooks to this repo: post-commit runs \`commit\`,
                                           prepare-commit-msg runs \`commit-msg\`

Environment overrides: PROJECTBOARD_API_URL, PROJECTBOARD_API_KEY, PROJECTBOARD_PROJECT, PROJECTBOARD_ACTOR`;

const SELF = fileURLToPath(import.meta.url);
const HOOK_MARKER = "# projectboard:post-commit";
const PREPARE_HOOK_MARKER = "# projectboard:prepare-commit-msg";

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/**
 * Picks the item a commit belongs to: one named in the message, then one in
 * the branch name, then (if the board is reachable) the most recently active
 * in-progress item.
 */
async function commitRef(api: ProjectboardClient | null, project: string, message: string): Promise<string | null> {
  const refRe = new RegExp(`\\b${project}-\\d+\\b`, "i");
  const inMessage = message.match(refRe);
  if (inMessage) return inMessage[0].toUpperCase();
  try {
    const inBranch = git(["rev-parse", "--abbrev-ref", "HEAD"]).match(refRe);
    if (inBranch) return inBranch[0].toUpperCase();
  } catch {
    /* no branch yet */
  }
  if (!api) return null;
  const active = await api.listItems(project, { status: "in_progress" }, 2500);
  active.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return active[0]?.ref ?? null;
}

/** Adds `line` to a git hook script once (found by its marker), creating the script if needed. */
function installHook(name: string, marker: string, line: string): void {
  const gitDir = resolve(git(["rev-parse", "--git-common-dir"]));
  const hookPath = join(gitDir, "hooks", name);
  const current = existsSync(hookPath) ? readFileSync(hookPath, "utf8") : "#!/bin/sh\n";
  if (current.includes(marker)) {
    console.log(`Already installed in ${hookPath}`);
    return;
  }
  writeFileSync(hookPath, `${current.replace(/\n?$/, "\n")}${marker}\n${line}\n`);
  chmodSync(hookPath, 0o755);
  console.log(`Installed ${hookPath}`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { values } = parseArgs({
    args: rest,
    options: {
      project: { type: "string" },
      name: { type: "string" },
      url: { type: "string" },
      key: { type: "string" },
      hook: { type: "boolean", default: false },
      create: { type: "boolean", default: false },
    },
    allowPositionals: true,
  });
  const cfg = resolveConfig();
  if (values.project) cfg.project = values.project.toUpperCase();
  const api = new ProjectboardClient(cfg);

  switch (command) {
    case "mcp":
      await runMcpServer();
      return;

    case "brief": {
      if (values.hook) {
        // Session-start hooks must never block or break a session: short timeout, no output on failure.
        if (!cfg.project || !cfg.apiKey) return;
        try {
          console.log(renderBrief(await api.brief(cfg.project, 4000)));
          console.log(
            "\n(Projectboard is the durable record for this repo. Use the projectboard_* MCP tools to capture ideas, log decisions, move items and leave a session note before finishing.)",
          );
        } catch (err) {
          console.log(`(Projectboard brief unavailable: ${err instanceof Error ? err.message : String(err)})`);
        }
        return;
      }
      if (!cfg.project) throw new Error(`No project. Pass --project KEY or run \`projectboard init\`.`);
      console.log(renderBrief(await api.brief(cfg.project)));
      return;
    }

    case "commit": {
      // Runs from a git hook: never fail the commit.
      if (!cfg.project || !cfg.apiKey) return;
      try {
        const sha = git(["rev-parse", "HEAD"]);
        const message = git(["log", "-1", "--format=%B"]);
        let branch: string | null = null;
        try {
          branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
        } catch {
          /* detached or no branch yet */
        }
        const { linked } = await api.linkCommit(cfg.project, { sha, message, branch }, 5000);
        if (linked.length) console.log(`projectboard: linked ${sha.slice(0, 7)} to ${linked.join(", ")}`);
      } catch {
        /* offline or unconfigured — the commit itself is what matters */
      }
      return;
    }

    case "commit-msg": {
      // Runs from prepare-commit-msg: never fail or block the commit.
      const [file, source] = rest;
      if (!file || !cfg.project || source === "merge" || source === "squash") return;
      try {
        const original = readFileSync(file, "utf8");
        if (new RegExp(`^\\s*${cfg.project}-\\d+\\b`, "i").test(original)) return;
        // "KEY-?: …" is a placeholder for "the ticket in progress" (e.g. from a commit message generator).
        const message = original.replace(new RegExp(`^\\s*${cfg.project}-\\?:?\\s*`, "i"), "").replace(/^\s+/, "");
        const ref = await commitRef(cfg.apiKey ? api : null, cfg.project, message).catch(() => null);
        if (ref) writeFileSync(file, `${ref}: ${message}`);
        else if (message !== original) writeFileSync(file, message);
      } catch {
        /* the commit itself is what matters */
      }
      return;
    }

    case "init": {
      const key = values.project?.toUpperCase();
      if (!key) throw new Error("Usage: projectboard init --project KEY [--name NAME] [--create]");
      const path = join(process.cwd(), REPO_CONFIG_FILE);
      writeFileSync(path, JSON.stringify({ project: key }, null, 2) + "\n");
      console.log(`Wrote ${path}`);
      if (values.create) {
        const p = await api.createProject({ key, name: values.name ?? key });
        console.log(`Created project ${p.key} — ${p.name}`);
      }
      return;
    }

    case "config": {
      if (values.url || values.key) {
        writeUserConfig({ ...(values.url ? { apiUrl: values.url } : {}), ...(values.key ? { apiKey: values.key } : {}) });
        console.log(`Saved ${userConfigPath()}`);
      }
      const now = resolveConfig();
      const repo = findRepoConfig();
      console.log(`API url:  ${now.apiUrl}`);
      console.log(`API key:  ${now.apiKey ? `${now.apiKey.slice(0, 7)}…` : "(not set)"}`);
      console.log(`Project:  ${now.project ?? "(none)"}${repo ? `  (from ${repo.path})` : ""}`);
      return;
    }

    case "install-git-hook": {
      installHook("post-commit", HOOK_MARKER, `(node "${SELF}" commit &) >/dev/null 2>&1`);
      installHook("prepare-commit-msg", PREPARE_HOOK_MARKER, `node "${SELF}" commit-msg "$1" "$2" >/dev/null 2>&1 || true`);
      return;
    }

    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      return;

    default:
      throw new Error(`Unknown command "${command}".\n\n${HELP}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
