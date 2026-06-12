import { APIGatewayProxyEventV2 } from "aws-lambda";
import { Types } from "mongoose";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { PaymentAccount } from "../models/PaymentAccount";
import { Expense } from "../models/Expense";
import { Income } from "../models/Income";
import "../models/Category"; // Register for populate

export async function getAll(_event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const accounts = await PaymentAccount.find({ isActive: true }).sort({ type: 1, name: 1 }).lean();
    return success(accounts);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch accounts");
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      name: string;
      type: string;
      emoji?: string;
      color?: string;
      lastFour?: string;
    }>(event);
    const account = await PaymentAccount.create(body);
    return success(account.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create account");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Partial<{
      name: string;
      type: string;
      emoji: string;
      color: string;
      lastFour: string;
      isActive: boolean;
    }>>(event);
    const account = await PaymentAccount.findByIdAndUpdate(id, body, { new: true }).lean();
    if (!account) return error("Account not found", 404);
    return success(account);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update account");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    // Soft delete — keep for historical expense references
    const account = await PaymentAccount.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!account) return error("Account not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete account");
  }
}

export async function getSummary(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Account ID is required", 400);

    const account = await PaymentAccount.findById(id).lean();
    if (!account) return error("Account not found", 404);

    const { month, months } = event.queryStringParameters || {};
    const matchFilter: Record<string, unknown> = { accountId: new Types.ObjectId(id) };
    if (month) {
      matchFilter.month = month;
    } else if (months) {
      const n = parseInt(months, 10);
      const since = new Date();
      since.setMonth(since.getMonth() - n);
      since.setDate(1);
      since.setHours(0, 0, 0, 0);
      matchFilter.date = { $gte: since };
    }

    const [expenseAgg, incomeAgg] = await Promise.all([
      Expense.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      Income.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totalExpenses = expenseAgg[0]?.total ?? 0;
    const totalIncome = incomeAgg[0]?.total ?? 0;
    const expenseCount = expenseAgg[0]?.count ?? 0;
    const incomeCount = incomeAgg[0]?.count ?? 0;

    return success({
      account,
      totalExpenses,
      totalIncome,
      remaining: totalIncome - totalExpenses,
      expenseCount,
      incomeCount,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get account summary");
  }
}

export async function getBreakdown(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Account ID is required", 400);

    const { month, months } = event.queryStringParameters || {};
    const accountObjectId = new Types.ObjectId(id);

    const expenseMatch: Record<string, unknown> = { accountId: accountObjectId };
    const incomeMatch: Record<string, unknown> = { accountId: accountObjectId };

    if (month) {
      expenseMatch.month = month;
      incomeMatch.month = month;
    } else if (months) {
      const n = parseInt(months, 10);
      const since = new Date();
      since.setMonth(since.getMonth() - n);
      since.setDate(1);
      since.setHours(0, 0, 0, 0);
      expenseMatch.date = { $gte: since };
      incomeMatch.date = { $gte: since };
    }

    const [categoryBreakdown, incomeBreakdown, dailyExpenses, dailyIncome, expAgg, incAgg] =
      await Promise.all([
        Expense.aggregate([
          { $match: expenseMatch },
          { $group: { _id: "$categoryId", amount: { $sum: "$amount" }, count: { $sum: 1 } } },
          { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
          { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              amount: 1,
              count: 1,
              name: { $ifNull: ["$category.name", "Uncategorized"] },
              emoji: { $ifNull: ["$category.emoji", "📦"] },
              color: { $ifNull: ["$category.color", "#94a3b8"] },
            },
          },
          { $sort: { amount: -1 } },
          { $limit: 8 },
        ]),
        Income.aggregate([
          { $match: incomeMatch },
          {
            $group: {
              _id: { source: "$source", type: "$type" },
              amount: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              source: "$_id.source",
              type: "$_id.type",
              amount: 1,
              count: 1,
            },
          },
          { $sort: { amount: -1 } },
          { $limit: 8 },
        ]),
        Expense.aggregate([
          { $match: expenseMatch },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
              amount: { $sum: "$amount" },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Income.aggregate([
          { $match: incomeMatch },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
              amount: { $sum: "$amount" },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Expense.aggregate([
          { $match: expenseMatch },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Income.aggregate([
          { $match: incomeMatch },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
      ]);

    const dailyMap: Record<string, { expenses: number; income: number }> = {};
    for (const d of dailyExpenses) {
      dailyMap[d._id] = { expenses: d.amount, income: 0 };
    }
    for (const d of dailyIncome) {
      if (dailyMap[d._id]) dailyMap[d._id].income = d.amount;
      else dailyMap[d._id] = { expenses: 0, income: d.amount };
    }
    const dailyTotals = Object.entries(dailyMap)
      .map(([date, vals]) => ({ date, ...vals }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalExpenses = expAgg[0]?.total ?? 0;
    const totalIncome = incAgg[0]?.total ?? 0;

    return success({
      summary: { totalExpenses, totalIncome, remaining: totalIncome - totalExpenses },
      categoryBreakdown,
      incomeBreakdown,
      dailyTotals,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get account breakdown");
  }
}
