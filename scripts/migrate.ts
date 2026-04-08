/**
 * One-time migration script: imports Excel data into MongoDB Atlas.
 *
 * Usage:
 *   MONGODB_URI=<uri> npx ts-node scripts/migrate.ts \
 *     --file=scripts/data/Dishant_Financial_Planner_2025-2030_v2.xlsx
 *
 * Reads 5 Excel sheets:
 *   - Monthly Tracker  → Income + Expense documents per month
 *   - Investment Tracker → Investment snapshots (current balances)
 *   - Goal Tracker → Goal documents
 *   - InvestmentSaving History → Investment snapshots per month
 *   - Extra Income → bonus Income documents
 *
 * Also seeds default Categories if collection is empty.
 */

import * as path from "path";
import * as XLSX from "xlsx";
import mongoose from "mongoose";
import * as dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../backend/.env") });

// ─── Minimal Mongoose models (inline, no import of backend src) ─────────────

const CategorySchema = new mongoose.Schema({ name: String, emoji: String, color: String, type: String, isDefault: Boolean }, { timestamps: true });
const ExpenseSchema = new mongoose.Schema({ amount: Number, owner: String, categoryId: mongoose.Schema.Types.ObjectId, date: Date, notes: String, month: String }, { timestamps: true });
const IncomeSchema = new mongoose.Schema({ amount: Number, owner: String, type: String, source: String, date: Date, notes: String, month: String, goalAllocation: Array }, { timestamps: true });
const InvestmentSchema = new mongoose.Schema({ accountType: String, month: String, balance: Number, contribution: Number, withdrawals: Number, notes: String }, { timestamps: true });
const GoalSchema = new mongoose.Schema({ name: String, targetAmount: Number, savedAmount: Number, targetDate: Date, priority: String, category: String, status: String, emoji: String, color: String, notes: String }, { timestamps: true });
InvestmentSchema.index({ accountType: 1, month: 1 }, { unique: true });

const Category = mongoose.model("Category", CategorySchema);
const Expense = mongoose.model("Expense", ExpenseSchema);
const Income = mongoose.model("Income", IncomeSchema);
const Investment = mongoose.model("Investment", InvestmentSchema);
const Goal = mongoose.model("Goal", GoalSchema);

// ─── Helpers ────────────────────────────────────────────────────────────────

function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function parseMonthKey(val: unknown): string {
  if (val instanceof Date) return toMonthKey(val);
  if (typeof val === "string" && /^\d{4}-\d{2}$/.test(val)) return val;
  if (typeof val === "number") {
    // Excel serial date
    const d = XLSX.SSF.parse_date_code(val);
    return `${d.y}-${String(d.m).padStart(2, "0")}`;
  }
  return String(val ?? "").slice(0, 7);
}

function safeNum(v: unknown): number {
  const n = parseFloat(String(v ?? "0").replace(/[^0-9.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

function monthToDate(monthKey: string): Date {
  return new Date(`${monthKey}-01T12:00:00.000Z`);
}

// ─── Default Categories ──────────────────────────────────────────────────────

const DEFAULT_CATEGORIES = [
  { name: "Groceries",     emoji: "🛒", color: "#059669", type: "expense"  },
  { name: "Rent",          emoji: "🏠", color: "#4f46e5", type: "expense"  },
  { name: "Utilities",     emoji: "⚡", color: "#d97706", type: "expense"  },
  { name: "Transport",     emoji: "🚗", color: "#0891b2", type: "expense"  },
  { name: "Dining",        emoji: "🍽️", color: "#db2777", type: "expense"  },
  { name: "Entertainment", emoji: "🎬", color: "#7c3aed", type: "expense"  },
  { name: "Healthcare",    emoji: "💊", color: "#dc2626", type: "expense"  },
  { name: "Shopping",      emoji: "🛍️", color: "#ea580c", type: "expense"  },
  { name: "Family Support",emoji: "❤️", color: "#e11d48", type: "expense"  },
  { name: "Salary",        emoji: "💼", color: "#16a34a", type: "income"   },
  { name: "Bonus",         emoji: "🎁", color: "#ca8a04", type: "income"   },
  { name: "Dividend",      emoji: "📈", color: "#0d9488", type: "income"   },
  { name: "Other",         emoji: "📦", color: "#64748b", type: "both"     },
];

// ─── Account type mapping (from Excel header → enum key) ────────────────────

const ACCOUNT_MAP: Record<string, string> = {
  "RRSP":                    "RRSP",
  "TFSA":                    "TFSA_Dishant",
  "TFSA(Dishant)":           "TFSA_Dishant",
  "TFSA(Jhnavi)":            "TFSA_Jhanvi",
  "TFSA(Jhanvi)":            "TFSA_Jhanvi",
  "FHSA(Dishant)":           "FHSA_Dishant",
  "FHSA(Jhanvi)":            "FHSA_Jhanvi",
  "30days notice saving(2.75%)": "Savings_30Day",
  "6 months GIC(2.8%)":      "GIC_6mo",
  "9 months GIC(2.85%)":     "GIC_9mo",
  "1 year GIC(3.10%)":       "GIC_1yr",
  "Dishant Emergency(RBC)":  "Emergency_RBC",
};

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const fileFlagIdx = args.findIndex((a) => a.startsWith("--file="));
  const filePath = fileFlagIdx >= 0
    ? path.resolve(args[fileFlagIdx].replace("--file=", ""))
    : path.resolve(__dirname, "data/family-finance.xlsx");

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI not set. Copy backend/.env.example to backend/.env and fill in values.");

  console.log("📊  Reading Excel:", filePath);
  const wb = XLSX.readFile(filePath);

  console.log("🔌  Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("✅  Connected.");

  // ── 1. Seed categories ──────────────────────────────────────────────────
  const catCount = await Category.countDocuments();
  let catMap: Record<string, mongoose.Types.ObjectId> = {};

  if (catCount === 0) {
    console.log("🗂   Seeding default categories...");
    const inserted = await Category.insertMany(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, isDefault: true }))
    );
    inserted.forEach((c) => { catMap[(c as any).name as string] = (c as any)._id; });
    console.log(`    ✓ ${inserted.length} categories seeded.`);
  } else {
    const existing = await Category.find().lean();
    existing.forEach((c) => { catMap[(c as any).name] = (c as any)._id; });
    console.log(`    ✓ ${existing.length} existing categories loaded.`);
  }

  const familySupportId = catMap["Family Support"];
  const salaryId        = catMap["Salary"];
  const dividendId      = catMap["Dividend"];
  const bonusId         = catMap["Bonus"];
  const otherCatId      = catMap["Other"];

  // ── 2. Parse Monthly Tracker ────────────────────────────────────────────
  if (wb.SheetNames.includes("Monthly Tracker")) {
    const ws = wb.Sheets["Monthly Tracker"];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });

    const incomeToInsert: object[] = [];
    const expenseToInsert: object[] = [];

    for (const row of rows) {
      const monthRaw = row["Month"];
      if (!monthRaw) continue;
      const month = parseMonthKey(monthRaw);
      if (!/^\d{4}-\d{2}$/.test(month)) continue;
      const date = monthToDate(month);

      const incDishant = safeNum(row["Income (net- Dishant)"]);
      const incJhanvi  = safeNum(row["Income (net- Jhanvi)"]);
      const dividend   = safeNum(row["Dividend"]);
      const expenses   = safeNum(row["Expenses (total)"]);
      const famSupport = safeNum(row["Family Support"]);

      if (incDishant > 0)
        incomeToInsert.push({ amount: incDishant, owner: "Dishant", type: "salary", source: "Employment", date, notes: "", month, categoryId: salaryId, goalAllocation: [] });
      if (incJhanvi > 0)
        incomeToInsert.push({ amount: incJhanvi, owner: "Jhanvi",  type: "salary", source: "Employment", date, notes: "", month, categoryId: salaryId, goalAllocation: [] });
      if (dividend > 0)
        incomeToInsert.push({ amount: dividend, owner: "Family", type: "dividend", source: "Investments", date, notes: "", month, categoryId: dividendId, goalAllocation: [] });

      if (expenses > 0)
        expenseToInsert.push({ amount: expenses, owner: "Family", categoryId: otherCatId, date, notes: "Monthly expenses total", month });
      if (famSupport > 0)
        expenseToInsert.push({ amount: famSupport, owner: "Family", categoryId: familySupportId, date, notes: "Family support", month });
    }

    await Income.insertMany(incomeToInsert);
    await Expense.insertMany(expenseToInsert);
    console.log(`📥  Monthly Tracker → ${incomeToInsert.length} income + ${expenseToInsert.length} expense docs.`);
  }

  // ── 3. Parse Extra Income ───────────────────────────────────────────────
  if (wb.SheetNames.includes("Extra Income")) {
    const ws = wb.Sheets["Extra Income"];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });
    const extraToInsert: object[] = [];

    for (const row of rows) {
      const dateRaw = row["Date (YYYY-MM-DD)"];
      if (!dateRaw) continue;
      const dateStr = dateRaw instanceof Date ? dateRaw.toISOString().slice(0, 10) : String(dateRaw).slice(0, 10);
      const date = new Date(dateStr);
      const month = toMonthKey(date);
      const amount = safeNum(row["Amount (CAD)"]);
      if (amount <= 0) continue;

      extraToInsert.push({
        amount,
        owner: "Dishant",
        type: "bonus",
        source: String(row["Source"] ?? ""),
        date,
        notes: String(row["Notes"] ?? ""),
        month,
        categoryId: bonusId,
        goalAllocation: [],
      });
    }

    await Income.insertMany(extraToInsert);
    console.log(`💰  Extra Income → ${extraToInsert.length} bonus income docs.`);
  }

  // ── 4. Parse Investment Tracker (current balances) ──────────────────────
  if (wb.SheetNames.includes("Investment Tracker")) {
    const ws = wb.Sheets["Investment Tracker"];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });
    const currentMonth = toMonthKey(new Date());
    const snapshots: object[] = [];

    for (const row of rows) {
      const account = String(row["Account"] ?? "").trim();
      if (!account || account.toLowerCase().includes("total")) continue;
      const accountType = ACCOUNT_MAP[account];
      if (!accountType) continue;

      const balance = safeNum(row["Current Balance (CAD)"]);
      const employerMatch = safeNum(row["Employer Match (if any)"]);

      snapshots.push({
        accountType,
        month: currentMonth,
        balance,
        contribution: employerMatch,
        withdrawals: 0,
        notes: String(row["Notes"] ?? ""),
      });
    }

    for (const snap of snapshots) {
      await Investment.findOneAndUpdate(
        { accountType: (snap as any).accountType, month: (snap as any).month },
        snap,
        { upsert: true }
      );
    }
    console.log(`📈  Investment Tracker → ${snapshots.length} account snapshots (${currentMonth}).`);
  }

  // ── 5. Parse InvestmentSaving History (monthly snapshots) ───────────────
  if (wb.SheetNames.includes("InvestmentSaving History")) {
    const ws = wb.Sheets["InvestmentSaving History"];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });
    let histCount = 0;

    const histAccountMap: Record<string, string> = {
      "RRSP": "RRSP",
      "TFSA": "TFSA_Dishant",
    };

    for (const row of rows) {
      const monthRaw = row["Month"];
      if (!monthRaw) continue;
      const month = parseMonthKey(monthRaw);
      if (!/^\d{4}-\d{2}$/.test(month)) continue;

      for (const [colName, accountType] of Object.entries(histAccountMap)) {
        const balance = safeNum(row[colName]);
        if (balance <= 0) continue;
        await Investment.findOneAndUpdate(
          { accountType, month },
          { accountType, month, balance, contribution: 0, withdrawals: 0, notes: "Migrated from history" },
          { upsert: true }
        );
        histCount++;
      }
    }
    console.log(`📊  InvestmentSaving History → ${histCount} historical snapshots.`);
  }

  // ── 6. Parse Goal Tracker ───────────────────────────────────────────────
  if (wb.SheetNames.includes("Goal Tracker")) {
    const ws = wb.Sheets["Goal Tracker"];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });

    const GOAL_META: Record<string, { emoji: string; color: string; category: string }> = {
      "Car (used)":                         { emoji: "🚗", color: "#0891b2", category: "car"       },
      "House Down Payment":                 { emoji: "🏠", color: "#4f46e5", category: "house"     },
      "Cancun Trip":                        { emoji: "✈️", color: "#db2777", category: "vacation"  },
      "Emergency Fund (6 months essential)":{ emoji: "🛡️", color: "#059669", category: "emergency" },
    };

    const goalsToInsert: object[] = [];
    for (const row of rows) {
      const name = String(row["Goal Name"] ?? "").trim();
      if (!name) continue;
      const target = safeNum(row["Target Amount (CAD)"]);
      const saved  = safeNum(row["Current Saved (CAD)"]);
      const priority = String(row["Priority"] ?? "medium").toLowerCase().replace("highest", "high") as "high" | "medium" | "low";

      let targetDate: Date | undefined;
      const targetDateRaw = row["Target Date (YYYY-MM)"];
      if (targetDateRaw) {
        const td = parseMonthKey(targetDateRaw);
        if (/^\d{4}-\d{2}$/.test(td)) targetDate = new Date(`${td}-01T12:00:00.000Z`);
      }

      const status = saved >= target ? "completed" : "active";
      const meta = GOAL_META[name] ?? { emoji: "🎯", color: "#64748b", category: "other" };

      goalsToInsert.push({
        name,
        targetAmount: target,
        savedAmount: saved,
        targetDate,
        priority,
        category: meta.category,
        status,
        emoji: meta.emoji,
        color: meta.color,
        notes: String(row["Notes"] ?? ""),
      });
    }

    await Goal.insertMany(goalsToInsert);
    console.log(`🎯  Goal Tracker → ${goalsToInsert.length} goals.`);
  }

  // ── Done ────────────────────────────────────────────────────────────────
  console.log("\n✅  Migration complete!");
  console.log("   Next steps:");
  console.log("   1. Start backend: cd backend && npm run dev");
  console.log("   2. Start frontend: cd frontend && npm run dev");
  console.log("   3. Open http://localhost:5173\n");

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌  Migration failed:", err);
  process.exit(1);
});
