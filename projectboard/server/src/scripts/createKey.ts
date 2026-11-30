/**
 * Creates a workspace (or reuses one by name) and issues an API key for it.
 *   npm run create-key -- --workspace "Personal" --name "laptop"
 * The key is printed once and only its hash is stored.
 */
import { parseArgs } from "node:util";
import { ObjectId } from "mongodb";
import { collections, ensureIndexes } from "../db.js";
import { generateKey, hashKey } from "../auth.js";

const { values } = parseArgs({
  options: {
    workspace: { type: "string", default: "Personal" },
    name: { type: "string", default: "default" },
  },
});

await ensureIndexes();
const { workspaces, apiKeys } = await collections();

const workspaceName = values.workspace ?? "Personal";
let workspace = await workspaces.findOne({ name: workspaceName });
if (!workspace) {
  workspace = { _id: new ObjectId(), name: workspaceName, createdAt: new Date() };
  await workspaces.insertOne(workspace);
}

const { key, prefix } = generateKey();
await apiKeys.insertOne({
  _id: new ObjectId(),
  workspaceId: workspace._id,
  name: values.name ?? "default",
  prefix,
  keyHash: hashKey(key),
  createdAt: new Date(),
  lastUsedAt: null,
});

console.log(`Workspace: ${workspace.name} (${workspace._id.toHexString()})`);
console.log(`API key:   ${key}`);
console.log("Store it now — it cannot be shown again.");
process.exit(0);
