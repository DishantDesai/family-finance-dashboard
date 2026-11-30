import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Expense } from "../models/Expense";
import { Income } from "../models/Income";
import "../models/Category"; // Register Category schema for .populate()
import "../models/PaymentAccount"; // Register PaymentAccount schema for .populate()

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month, owner, categoryId, accountId } =
      event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (month) filter.month = month;
    if (owner && owner !== "all") filter.owner = owner;
    if (categoryId) filter.categoryId = categoryId;
    if (accountId) filter.accountId = accountId;
    const expenses = await Expense.find(filter)
      .populate("categoryId", "name emoji color excludeFromTotals expenseType")
      .populate("accountId", "name type emoji color lastFour")
      .sort({ date: -1 })
      .lean();
    return success(expenses);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch expenses",
    );
  }
}

export async function getRecurringExpenses() {
  try {
    await dbConnect();
    const expenses = await Expense.find({ isRecurring: true })
      .populate("categoryId", "name emoji color excludeFromTotals expenseType")
      .populate("accountId", "name type emoji color lastFour")
      .lean();
    return success(expenses);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch recurring expenses",
    );
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      amount: number;
      owner: string;
      categoryId: string;
      subcategory?: string;
      date: string;
      notes?: string;
      month: string;
      isRecurring?: boolean;
      recurringDay?: number;
      accountId?: string | null;
    }>(event);
    const expense = await Expense.create(body);
    await expense.populate("categoryId", "name emoji color expenseType");
    const populated = await expense.populate(
      "accountId",
      "name type emoji color lastFour",
    );
    return success(populated.toObject(), 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to create expense",
    );
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<
      Partial<{
        amount: number;
        owner: string;
        categoryId: string;
        subcategory: string;
        date: string;
        notes: string;
        month: string;
        isRecurring: boolean;
        recurringDay: number;
        accountId: string | null;
      }>
    >(event);
    const expense = await Expense.findByIdAndUpdate(id, body, { new: true })
      .populate("categoryId", "name emoji color expenseType")
      .populate("accountId", "name type emoji color lastFour")
      .lean();
    if (!expense) return error("Expense not found", 404);
    return success(expense);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to update expense",
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const expense = await Expense.findByIdAndDelete(id);
    if (!expense) return error("Expense not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete expense",
    );
  }
}

export async function getStats(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { from, to, owner } = event.queryStringParameters || {};

    const matchStage: Record<string, unknown> = {};
    if (from || to) {
      const monthRange: Record<string, string> = {};
      if (from) monthRange.$gte = from;
      if (to) monthRange.$lte = to;
      matchStage.month = monthRange;
    }
    if (owner && owner !== "all") matchStage.owner = owner;

    const raw = await Expense.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "cat",
        },
      },
      { $unwind: { path: "$cat", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { month: "$month", catId: { $toString: "$categoryId" } },
          total: { $sum: "$amount" },
          name: { $first: { $ifNull: ["$cat.name", "Uncategorized"] } },
          emoji: { $first: { $ifNull: ["$cat.emoji", "📦"] } },
          color: { $first: { $ifNull: ["$cat.color", "#64748b"] } },
          excludeFromTotals: {
            $first: { $ifNull: ["$cat.excludeFromTotals", false] },
          },
        },
      },
      { $sort: { "_id.month": 1 } },
    ]);

    type MonthData = {
      total: number;
      excludedTotal: number;
      categories: Array<{
        categoryId: string;
        name: string;
        emoji: string;
        color: string;
        total: number;
        excludeFromTotals: boolean;
      }>;
    };

    const byMonth: Record<string, MonthData> = {};
    for (const row of raw) {
      const month: string = row._id.month;
      if (!byMonth[month])
        byMonth[month] = { total: 0, excludedTotal: 0, categories: [] };
      const cat = {
        categoryId: row._id.catId ?? "__uncategorized__",
        name: row.name as string,
        emoji: row.emoji as string,
        color: row.color as string,
        total: row.total as number,
        excludeFromTotals: row.excludeFromTotals as boolean,
      };
      byMonth[month].categories.push(cat);
      if (cat.excludeFromTotals) {
        byMonth[month].excludedTotal += cat.total;
      } else {
        byMonth[month].total += cat.total;
      }
    }

    const monthlyTotals = Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data }));

    const numMonths = monthlyTotals.length;
    const grandTotal = monthlyTotals.reduce((s, m) => s + m.total, 0);
    const excludedGrandTotal = monthlyTotals.reduce(
      (s, m) => s + m.excludedTotal,
      0,
    );

    // Earliest month across ALL data (not filtered by range)
    const earliest = await Expense.findOne({})
      .sort({ month: 1 })
      .select("month")
      .lean();

    return success({
      monthlyTotals,
      grandTotal,
      avgMonthly: numMonths > 0 ? grandTotal / numMonths : 0,
      familySupportTotal: excludedGrandTotal,
      familySupportAvg: numMonths > 0 ? excludedGrandTotal / numMonths : 0,
      earliestMonth: earliest?.month ?? null,
    });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get expense stats",
    );
  }
}

export async function monthlyTotals(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month) return error("month query param required", 400);

    const totals = await Expense.aggregate([
      { $match: { month } },
      {
        $group: {
          _id: "$categoryId",
          total: { $sum: "$amount" },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: "$category" },
      {
        $project: {
          categoryId: "$_id",
          categoryName: "$category.name",
          categoryEmoji: "$category.emoji",
          categoryColor: "$category.color",
          total: 1,
        },
      },
    ]);

    const grandTotal = await Expense.aggregate([
      { $match: { month } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    return success({
      byCategory: totals,
      grandTotal: grandTotal[0]?.total ?? 0,
    });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get monthly totals",
    );
  }
}

// ─── Cumulative Carry Forward (all months ≤ given month) ─────────────────────

export async function getCarryForward(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month) return error("month query param required", 400);

    const [incomeAgg, expenseAgg] = await Promise.all([
      Income.aggregate<{ total: number }>([
        { $match: { month: { $lte: month } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<{ regularTotal: number; familySupportTotal: number }>([
        { $match: { month: { $lte: month } } },
        {
          $lookup: {
            from: "categories",
            localField: "categoryId",
            foreignField: "_id",
            as: "cat",
          },
        },
        { $unwind: { path: "$cat", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: null,
            regularTotal: {
              $sum: {
                $cond: [
                  { $ne: [{ $ifNull: ["$cat.excludeFromTotals", false] }, true] },
                  "$amount",
                  0,
                ],
              },
            },
            familySupportTotal: {
              $sum: {
                $cond: [{ $eq: ["$cat.name", "Family Support"] }, "$amount", 0],
              },
            },
          },
        },
      ]),
    ]);

    const totalIncome = incomeAgg[0]?.total ?? 0;
    const regularExpenses = expenseAgg[0]?.regularTotal ?? 0;
    const familySupport = expenseAgg[0]?.familySupportTotal ?? 0;
    const carryForward = totalIncome - regularExpenses - familySupport;

    return success({ month, totalIncome, regularExpenses, familySupport, carryForward });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get carry forward");
  }
}
