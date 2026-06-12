import { APIGatewayProxyEventV2 } from "aws-lambda";
import { Types } from "mongoose";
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

interface PopulatedCategory {
  _id: Types.ObjectId;
  name: string;
  emoji: string;
  color: string;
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
    const body = parseBody<{ categoryId: string; budgetAmount: number }>(event);

    if (!body.categoryId || typeof body.budgetAmount !== "number") {
      return error("categoryId and budgetAmount are required", 400);
    }
    if (body.budgetAmount < 0) {
      return error("budgetAmount must be >= 0", 400);
    }

    const budget = await Budget.findOneAndUpdate(
      { categoryId: body.categoryId },
      { budgetAmount: body.budgetAmount, isActive: true },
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
    const body = parseBody<{ budgetAmount?: number; isActive?: boolean }>(event);

    const updates: Record<string, unknown> = {};
    if (typeof body.budgetAmount === "number") {
      if (body.budgetAmount < 0) return error("budgetAmount must be >= 0", 400);
      updates.budgetAmount = body.budgetAmount;
    }
    if (typeof body.isActive === "boolean") updates.isActive = body.isActive;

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

export async function getStatus(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month) return error("month query param required", 400);

    const [budgets, actualTotals] = await Promise.all([
      Budget.find({ isActive: { $ne: false } })
        .populate<{ categoryId: PopulatedCategory }>(
          "categoryId",
          "name emoji color"
        )
        .lean(),
      Expense.aggregate<{ _id: Types.ObjectId; actual: number }>([
        { $match: { month } },
        { $group: { _id: "$categoryId", actual: { $sum: "$amount" } } },
      ]),
    ]);

    const actualMap = new Map(
      actualTotals.map((a) => [a._id.toString(), a.actual])
    );

    const status = budgets.map((b) => {
      const catId =
        b.categoryId && typeof b.categoryId === "object" && "_id" in b.categoryId
          ? (b.categoryId as PopulatedCategory)._id.toString()
          : String(b.categoryId);
      const actual = actualMap.get(catId) ?? 0;
      const pct = b.budgetAmount > 0 ? (actual / b.budgetAmount) * 100 : 0;
      return {
        ...b,
        month,
        actual,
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
        { $match: { month: { $in: months } } },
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
      return {
        categoryId: cid,
        name: cat.name,
        emoji: cat.emoji,
        color: cat.color,
        limit: b.budgetAmount,
        months: months.map((m) => ({
          month: m,
          actual: monthSeries.get(m) ?? 0,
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

    const [budgets, allCategories, agg] = await Promise.all([
      Budget.find({ isActive: { $ne: false } }).lean(),
      Category.find().lean(),
      Expense.aggregate<{
        _id: { categoryId: Types.ObjectId; month: string };
        actual: number;
      }>([
        { $match: { month: { $in: months } } },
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

    // Only show categories that either have a budget OR have any spend in the window.
    const spendCategoryIds = new Set(
      agg.map((a) => a._id.categoryId.toString())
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
      return {
        categoryId: cid,
        name: c.name,
        emoji: c.emoji,
        color: c.color,
        limit,
        data: months.map((m) => {
          const actual = monthSeries.get(m) ?? 0;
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
