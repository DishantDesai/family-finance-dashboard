import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

/**
 * Resolution order (first wins):
 *   API url/key  → PROJECTBOARD_API_URL / PROJECTBOARD_API_KEY env → user config file
 *   project key  → PROJECTBOARD_PROJECT env → nearest .projectboard.json walking up from the cwd
 *
 * The user config holds the secret and lives outside every repo; .projectboard.json holds only
 * the project key, so it is safe to commit and tells any clone which board it belongs to.
 */

export const REPO_CONFIG_FILE = ".projectboard.json";
const DEFAULT_API_URL = "http://localhost:4100";

export interface UserConfig {
  apiUrl?: string;
  apiKey?: string;
}

export interface RepoConfig {
  project: string;
}

export function userConfigPath(): string {
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(base, "projectboard", "config.json");
}

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

export function readUserConfig(): UserConfig {
  return readJson<UserConfig>(userConfigPath()) ?? {};
}

export function writeUserConfig(patch: UserConfig) {
  const path = userConfigPath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ ...readUserConfig(), ...patch }, null, 2) + "\n", { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** Walks up from `start` looking for .projectboard.json. */
export function findRepoConfig(start = process.env.CLAUDE_PROJECT_DIR || process.cwd()) {
  let dir = resolve(start);
  for (;;) {
    const candidate = join(dir, REPO_CONFIG_FILE);
    if (existsSync(candidate)) {
      const cfg = readJson<RepoConfig>(candidate);
      if (cfg?.project) return { path: candidate, root: dir, config: cfg };
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export interface ResolvedConfig {
  apiUrl: string;
  apiKey: string | null;
  project: string | null;
  actorName: string;
}

export function resolveConfig(): ResolvedConfig {
  const user = readUserConfig();
  return {
    apiUrl: (process.env.PROJECTBOARD_API_URL || user.apiUrl || DEFAULT_API_URL).replace(/\/+$/, ""),
    apiKey: process.env.PROJECTBOARD_API_KEY || user.apiKey || null,
    project: (process.env.PROJECTBOARD_PROJECT || findRepoConfig()?.config.project || null)?.toUpperCase() ?? null,
    actorName: process.env.PROJECTBOARD_ACTOR || "Claude",
  };
}
