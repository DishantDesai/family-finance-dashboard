import { APIGatewayProxyEventV2 } from "aws-lambda";
import { Types } from "mongoose";
import { z } from "zod";
import { BUDGET_PERIODS } from "../config/constants";
import { periodOf, runningYearTotals, yearMonthsThrough } from "../utils/budgetPeriods";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Budget } from "../models/Budget";
import { MonthlyBudget } from "../models/MonthlyBudget";
import { Expense } from "../models/Expense";
import { Category } from "../models/Category";

// ─── Helpers ────────────────────────────────────────────────────────────────

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toMonthKey(d: Date) {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

function getPrevMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return toMonthKey(d);
}

/** Returns last N months ending at `from` (inclusive), oldest first. */
function getLastNMonths(n: number, from?: string): string[] {
  const months: string[] = [];
  let cur = from ?? toMonthKey(new Date());
  for (let i = 0; i < n; i++) {
    months.unshift(cur);
    cur = getPrevMonth(cur);
  }
  return months;
}

/**
 * The months to aggregate so a yearly budget's running total is right from the window's first
 * month: January of that year through the window's end.
 */
function withYearStart(months: string[]): string[] {
  return [...yearMonthsThrough(months[0]).slice(0, -1), ...months];
}

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const amount = z.number().finite().min(0, "budgetAmount must be >= 0").max(100_000_000);
const UpsertBudgetSchema = z.object({
  categoryId: objectId,
  budgetAmount: amount,
  period: z.enum(BUDGET_PERIODS).optional(),
});
const UpdateBudgetSchema = z.object({
  budgetAmount: amount.optional(),
  period: z.enum(BUDGET_PERIODS).optional(),
  isActive: z.boolean().optional(),
});

interface PopulatedCategory {
  _id: Types.ObjectId;
  name: string;
  emoji: string;
  color: string;
  excludeFromTotals?: boolean;
}

// ─── CRUD: Category Budgets ─────────────────────────────────────────────────

export async function getAll(_event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const budgets = await Budget.find({ isActive: { $ne: false } })
      .populate<{ categoryId: PopulatedCategory }>(
        "categoryId",
        "name emoji color"
      )
      .lean();
    return success(budgets);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch budgets");
  }
}

export async function upsert(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const parsed = UpsertBudgetSchema.safeParse(parseBody(event));
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid budget", 400);
    const body = parsed.data;

    const budget = await Budget.findOneAndUpdate(
      { categoryId: body.categoryId },
      // A budget saved without a period keeps the one it had (new ones default to monthly).
      { budgetAmount: body.budgetAmount, isActive: true, ...(body.period && { period: body.period }) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .populate<{ categoryId: PopulatedCategory }>(
        "categoryId",
        "name emoji color"
      )
      .lean();
    return success(budget, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to upsert budget");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Budget id required", 400);
    const parsed = UpdateBudgetSchema.safeParse(parseBody(event));
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid budget", 400);
    const updates = parsed.data;

    const budget = await Budget.findByIdAndUpdate(id, updates, { new: true })
      .populate<{ categoryId: PopulatedCategory }>(
        "categoryId",
        "name emoji color"
      )
      .lean();
    if (!budget) return error("Budget not found", 404);
    return success(budget);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update budget");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const budget = await Budget.findByIdAndDelete(id);
    if (!budget) return error("Budget not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete budget");
  }
}

// ─── Status (budgets joined with actual spending for a given month) ─────────
// Monthly budgets: that month's spending. Yearly budgets (FFD-54): spending from January of that
// year through the month, plus `monthActual` (the month on its own) for the "this month" badge.

export async function getStatus(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return error("month query param required (YYYY-MM)", 400);
    }

    const [budgets, actualTotals] = await Promise.all([
      Budget.find({ isActive: { $ne: false } })
        .populate<{ categoryId: PopulatedCategory }>(
          "categoryId",
          "name emoji color excludeFromTotals"
        )
        .lean(),
      Expense.aggregate<{ _id: { categoryId: Types.ObjectId; month: string }; actual: number }>([
        { $match: { month: { $in: yearMonthsThrough(month) } } },
        {
          $group: {
            _id: { categoryId: "$categoryId", month: "$month" },
            actual: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const monthMap = new Map<string, number>();
    const yearMap = new Map<string, number>();
    for (const a of actualTotals) {
      const cid = a._id.categoryId.toString();
      yearMap.set(cid, (yearMap.get(cid) ?? 0) + a.actual);
      if (a._id.month === month) monthMap.set(cid, a.actual);
    }

    const status = budgets.map((b) => {
      const catId =
        b.categoryId && typeof b.categoryId === "object" && "_id" in b.categoryId
          ? (b.categoryId as PopulatedCategory)._id.toString()
          : String(b.categoryId);
      const period = periodOf(b);
      const monthActual = monthMap.get(catId) ?? 0;
      const actual = period === "yearly" ? yearMap.get(catId) ?? 0 : monthActual;
      const pct = b.budgetAmount > 0 ? (actual / b.budgetAmount) * 100 : 0;
      return {
        ...b,
        period,
        month,
        actual,
        monthActual,
        utilizationPct: pct,
        isOverBudget: pct >= 100,
        isNearBudget: pct >= 90 && pct < 100,
      };
    });

    return success(status);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get budget status");
  }
}

// ─── Overall (singleton) Monthly Budget cap ─────────────────────────────────

export async function getMonthly(_event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const monthlyBudget = await MonthlyBudget.findOne({
      singleton: "primary",
    }).lean();
    return success(monthlyBudget);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get monthly budget"
    );
  }
}

export async function setMonthly(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{ totalBudget: number; notes?: string }>(event);
    if (typeof body.totalBudget !== "number" || body.totalBudget < 0) {
      return error("totalBudget must be a non-negative number", 400);
    }
    const mb = await MonthlyBudget.findOneAndUpdate(
      { singleton: "primary" },
      {
        singleton: "primary",
        totalBudget: body.totalBudget,
        notes: body.notes ?? "",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return success(mb, 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to set monthly budget"
    );
  }
}

// ─── Trend: last N months actual per category vs fixed limit ────────────────

export async function getTrend(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const monthsParam = parseInt(
      event.queryStringParameters?.months ?? "6",
      10
    );
    const monthsCount = Math.min(Math.max(1, monthsParam), 36);
    const months = getLastNMonths(monthsCount);
    const aggMonths = withYearStart(months);

    const [budgets, agg] = await Promise.all([
      Budget.find({ isActive: { $ne: false } })
        .populate<{ categoryId: PopulatedCategory }>(
          "categoryId",
          "name emoji color"
        )
        .lean(),
      Expense.aggregate<{
        _id: { categoryId: Types.ObjectId; month: string };
        actual: number;
      }>([
        { $match: { month: { $in: aggMonths } } },
        {
          $group: {
            _id: { categoryId: "$categoryId", month: "$month" },
            actual: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    // Build lookup: categoryId -> { month -> actual }
    const lookup = new Map<string, Map<string, number>>();
    for (const row of agg) {
      const cid = row._id.categoryId.toString();
      if (!lookup.has(cid)) lookup.set(cid, new Map());
      lookup.get(cid)!.set(row._id.month, row.actual);
    }

    const categories = budgets.map((b) => {
      const cat = b.categoryId as unknown as PopulatedCategory;
      const cid = cat._id.toString();
      const monthSeries = lookup.get(cid) ?? new Map<string, number>();
      const period = periodOf(b);
      // Yearly: the running total for the year (starts over each January).
      const yearly = runningYearTotals(aggMonths, (m) => monthSeries.get(m) ?? 0).slice(-months.length);
      return {
        categoryId: cid,
        name: cat.name,
        emoji: cat.emoji,
        color: cat.color,
        limit: b.budgetAmount,
        period,
        months: months.map((m, i) => ({
          month: m,
          actual: period === "yearly" ? yearly[i] : monthSeries.get(m) ?? 0,
        })),
      };
    });

    return success({ months, categories });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get trend");
  }
}

// ─── Overspend Heatmap: months × categories ─────────────────────────────────

export async function getOverspend(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const monthsParam = parseInt(
      event.queryStringParameters?.months ?? "12",
      10
    );
    const monthsCount = Math.min(Math.max(1, monthsParam), 36);
    const months = getLastNMonths(monthsCount);
    const aggMonths = withYearStart(months);

    const [budgets, allCategories, agg] = await Promise.all([
      Budget.find({ isActive: { $ne: false } }).lean(),
      Category.find().lean(),
      Expense.aggregate<{
        _id: { categoryId: Types.ObjectId; month: string };
        actual: number;
      }>([
        { $match: { month: { $in: aggMonths } } },
        {
          $group: {
            _id: { categoryId: "$categoryId", month: "$month" },
            actual: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const limitMap = new Map(
      budgets.map((b) => [b.categoryId.toString(), b.budgetAmount])
    );
    const periodMap = new Map(budgets.map((b) => [b.categoryId.toString(), periodOf(b)]));

    // Only show categories that either have a budget OR have any spend in the window.
    const spendCategoryIds = new Set(
      agg.filter((a) => months.includes(a._id.month)).map((a) => a._id.categoryId.toString())
    );
    const visibleCategories = allCategories.filter(
      (c) =>
        limitMap.has(c._id.toString()) || spendCategoryIds.has(c._id.toString())
    );

    const lookup = new Map<string, Map<string, number>>();
    for (const row of agg) {
      const cid = row._id.categoryId.toString();
      if (!lookup.has(cid)) lookup.set(cid, new Map());
      lookup.get(cid)!.set(row._id.month, row.actual);
    }

    const categories = visibleCategories.map((c) => {
      const cid = c._id.toString();
      const limit = limitMap.get(cid) ?? 0;
      const monthSeries = lookup.get(cid) ?? new Map<string, number>();
      const period = periodMap.get(cid) ?? "monthly";
      // Yearly: each cell is the year's running total, so it turns red once the year goes over.
      const yearly = runningYearTotals(aggMonths, (m) => monthSeries.get(m) ?? 0).slice(-months.length);
      return {
        categoryId: cid,
        name: c.name,
        emoji: c.emoji,
        color: c.color,
        limit,
        period,
        data: months.map((m, i) => {
          const actual = period === "yearly" ? yearly[i] : monthSeries.get(m) ?? 0;
          return {
            month: m,
            actual,
            limit,
            isOver: limit > 0 && actual > limit,
          };
        }),
      };
    });

    return success({ months, categories });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get overspend");
  }
}
