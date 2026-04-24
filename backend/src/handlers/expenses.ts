import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Expense } from "../models/Expense";
import "../models/Category";       // Register Category schema for .populate()
import "../models/PaymentAccount"; // Register PaymentAccount schema for .populate()

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month, owner, categoryId } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (month) filter.month = month;
    if (owner && owner !== "all") filter.owner = owner;
    if (categoryId) filter.categoryId = categoryId;
    const expenses = await Expense.find(filter)
      .populate("categoryId", "name emoji color")
      .populate("accountId", "name type emoji color lastFour")
      .sort({ date: -1 })
      .lean();
    return success(expenses);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch expenses");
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
    }>(event);
    const expense = await Expense.create(body);
    await expense.populate("categoryId", "name emoji color");
    const populated = await expense.populate("accountId", "name type emoji color lastFour");
    return success(populated.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create expense");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Partial<{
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
    }>>(event);
    const expense = await Expense.findByIdAndUpdate(id, body, { new: true })
      .populate("categoryId", "name emoji color")
      .populate("accountId", "name type emoji color lastFour")
      .lean();
    if (!expense) return error("Expense not found", 404);
    return success(expense);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update expense");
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
    return error(err instanceof Error ? err.message : "Failed to delete expense");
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
    return error(err instanceof Error ? err.message : "Failed to get monthly totals");
  }
}
