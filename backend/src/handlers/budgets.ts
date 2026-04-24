import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Budget } from "../models/Budget";
import { MonthlyBudget } from "../models/MonthlyBudget";
import { Expense } from "../models/Expense";
import "../models/Category"; // Register Category schema for .populate()

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (month) filter.month = month;
    const budgets = await Budget.find(filter)
      .populate("categoryId", "name emoji color")
      .lean();
    return success(budgets);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch budgets");
  }
}

export async function upsert(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{ categoryId: string; month: string; budgetAmount: number }>(event);
    const budget = await Budget.findOneAndUpdate(
      { categoryId: body.categoryId, month: body.month },
      { budgetAmount: body.budgetAmount },
      { upsert: true, new: true }
    )
      .populate("categoryId", "name emoji color")
      .lean();
    return success(budget, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to upsert budget");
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

export async function getStatus(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month) return error("month query param required", 400);

    const [budgets, actualTotals] = await Promise.all([
      Budget.find({ month }).populate("categoryId", "name emoji color").lean(),
      Expense.aggregate([
        { $match: { month } },
        { $group: { _id: "$categoryId", actual: { $sum: "$amount" } } },
      ]),
    ]);

    const actualMap = new Map(actualTotals.map((a) => [a._id.toString(), a.actual]));

    const status = budgets.map((b) => {
      const actual = actualMap.get(b.categoryId.toString()) ?? 0;
      const pct = b.budgetAmount > 0 ? (actual / b.budgetAmount) * 100 : 0;
      return {
        ...b,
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

export async function getMonthly(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month) return error("month query param required", 400);

    const [monthlyBudget, familySupportCat, expenseTotals] = await Promise.all([
      MonthlyBudget.findOne({ month }).lean(),
      // find the "Family Support" category by name to exclude it
      (async () => {
        const { Category } = await import("../models/Category");
        return Category.findOne({ name: "Family Support" }).lean();
      })(),
      Expense.aggregate([
        { $match: { month } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    let familySupportTotal = 0;
    if (familySupportCat) {
      const fs = await Expense.aggregate([
        { $match: { month, categoryId: familySupportCat._id } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);
      familySupportTotal = fs[0]?.total ?? 0;
    }

    const totalExpenses = expenseTotals[0]?.total ?? 0;
    const trackableExpenses = totalExpenses - familySupportTotal;

    const pct =
      monthlyBudget && monthlyBudget.totalBudget > 0
        ? (trackableExpenses / monthlyBudget.totalBudget) * 100
        : 0;

    return success({
      monthlyBudget,
      trackableExpenses,
      familySupportTotal,
      utilizationPct: pct,
      isOverBudget: pct >= 100,
      isNearBudget: pct >= 85 && pct < 100,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get monthly budget");
  }
}

export async function setMonthly(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{ month: string; totalBudget: number; notes?: string }>(event);
    const mb = await MonthlyBudget.findOneAndUpdate(
      { month: body.month },
      { totalBudget: body.totalBudget, notes: body.notes ?? "" },
      { upsert: true, new: true }
    ).lean();
    return success(mb, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to set monthly budget");
  }
}
