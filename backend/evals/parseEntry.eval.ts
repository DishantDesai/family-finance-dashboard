/**
 * Chat-bot parser eval (FFD-31): real Claude calls on typical family messages.
 * Run from backend/. Costs a fraction of a cent per run. Needs ANTHROPIC_API_KEY in backend/.env.
 *
 *   cd backend
 *   npx esbuild evals/parseEntry.eval.ts --bundle --platform=node --outfile=node_modules/.cache/parse-eval.cjs && node node_modules/.cache/parse-eval.cjs
 *
 * Add a case whenever the bot misreads a real message.
 */
import { readFileSync } from "node:fs";
import { parseEntry, type ParseContext } from "../src/bot/parseEntry";
import { callClaude } from "../src/bot/entryContext";
import { DEFAULT_CATEGORIES } from "../src/config/constants";
for (const line of readFileSync(`${process.cwd()}/.env`, "utf8").split("\n")) { const m = /^ANTHROPIC_API_KEY=(.*)$/.exec(line.trim()); if (m) process.env.ANTHROPIC_API_KEY = m[1].replace(/^["']|["']$/g, ""); }
const ctx: ParseContext = {
  sender: "Dishant", today: "2026-12-01",
  categories: DEFAULT_CATEGORIES.map((c, i) => ({ id: "cat" + i, name: c.name, type: c.type, subcategories: c.name === "Dining" ? ["Coffee", "Restaurants"] : [] })),
  accounts: [{ id: "a1", name: "Scotia Visa", lastFour: "4521" }, { id: "a2", name: "RBC Debit" }, { id: "a3", name: "Cash" }],
};
type Exp = Partial<Record<"kind"|"amount"|"categoryName"|"subcategory"|"date"|"owner"|"accountName"|"incomeType", unknown>>;
const cases: [string, Exp][] = [
  ["450 groceries costco", { kind: "expense", amount: 450, categoryName: "Groceries", date: "2026-12-01", owner: "Dishant", accountName: null }],
  ["salary 5200", { kind: "income", amount: 5200, incomeType: "salary", owner: "Dishant" }],
  ["60 uber yesterday", { kind: "expense", amount: 60, categoryName: "Transport", date: "2026-11-30" }],
  ["family 120 dinner", { kind: "expense", amount: 120, categoryName: "Dining", owner: "Family" }],
  ["paid 90 hydro with visa", { kind: "expense", amount: 90, categoryName: "Utilities", accountName: "Scotia Visa" }],
  [".75 coffee tim hortons", { kind: "expense", amount: 4.75, categoryName: "Dining", subcategory: "Coffee" }],
  ["rent 2100", { kind: "expense", amount: 2100, categoryName: "Rent" }],
  ["netflix 20.99 on card ending 4521", { kind: "expense", amount: 20.99, categoryName: "Entertainment", accountName: "Scotia Visa" }],
  ["got bonus 1.5k", { kind: "income", amount: 1500, incomeType: "bonus" }],
  ["jhanvi 45 pharmacy", { kind: "expense", amount: 45, categoryName: "Healthcare", owner: "Jhanvi" }],
  ["35 gas last friday", { kind: "expense", amount: 35, categoryName: "Transport", date: "2026-11-27" }],
  ["sent 300 to mom in india", { kind: "expense", amount: 300, categoryName: "Family Support" }],
  ["hi bot", { kind: "not_entry" }],
  ["how much did we spend this month?", { kind: "not_entry" }],
  ["groceries", { kind: "unclear" }],
  ["80 shoes cash", { kind: "expense", amount: 80, categoryName: "Shopping", accountName: "Cash" }],
];
(async () => {
  let pass = 0;
  for (const [msg, exp] of cases) {
    const r = await parseEntry(msg, ctx, callClaude) as Record<string, unknown>;
    const bad = Object.entries(exp).filter(([k, v]) => r[k] !== v).map(([k, v]) => `${k}: got ${JSON.stringify(r[k])} want ${JSON.stringify(v)}`);
    if (!bad.length) pass++;
    const got = r.kind === "expense" ? `expense ${r.amount} ${r.categoryName}${r.subcategory ? "/" + r.subcategory : ""} ${r.date} ${r.owner} ${r.accountName ?? "-"} "${r.notes}"` : r.kind === "income" ? `income ${r.amount} ${r.incomeType} ${r.date} ${r.owner} "${r.notes}"` : `${r.kind}${r.reason ? " (" + r.reason + ")" : ""}`;
    console.log(`${bad.length ? "✗" : "✓"} ${msg.padEnd(36)} → ${got}${bad.length ? "   ← " + bad.join("; ") : ""}`);
  }
  console.log(`\n${pass}/${cases.length} passed`);
  if (pass < cases.length) process.exitCode = 1;
})().catch((e) => { console.error("ERROR", e?.status, e?.message); process.exit(1); });
