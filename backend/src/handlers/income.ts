import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Income } from "../models/Income";

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month, owner, type, accountId } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (month) filter.month = month;
    if (owner && owner !== "all") filter.owner = owner;
    if (type && type !== "all") filter.type = type;
    if (accountId) filter.accountId = accountId;
    const income = await Income.find(filter)
      .populate("accountId", "name type emoji color lastFour")
      .sort({ date: -1 })
      .lean();
    return success(income);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch income");
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      amount: number;
      owner: string;
      type: string;
      source?: string;
      date: string;
      notes?: string;
      month: string;
      goalAllocation?: Array<{ goalId: string; amount: number }>;
    }>(event);
    const income = await Income.create(body);
    return success(income.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create income");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Record<string, unknown>>(event);
    const income = await Income.findByIdAndUpdate(id, body, { new: true }).lean();
    if (!income) return error("Income not found", 404);
    return success(income);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update income");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const income = await Income.findByIdAndDelete(id);
    if (!income) return error("Income not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete income");
  }
}

export async function getSources() {
  try {
    await dbConnect();
    const sources = await Income.distinct("source");
    return success(sources.filter(Boolean).sort());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch income sources");
  }
}

export async function getStats(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { from, to, owner, type } = event.queryStringParameters || {};

    const matchStage: Record<string, unknown> = {};
    if (from || to) {
      const monthRange: Record<string, string> = {};
      if (from) monthRange.$gte = from;
      if (to) monthRange.$lte = to;
      matchStage.month = monthRange;
    }
    if (owner && owner !== "all") matchStage.owner = owner;
    if (type && type !== "all") matchStage.type = type;

    // Aggregate current period by month + type
    const raw = await Income.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: "$month",
          total: { $sum: "$amount" },
          salary: { $sum: { $cond: [{ $eq: ["$type", "salary"] }, "$amount", 0] } },
          bonus: { $sum: { $cond: [{ $eq: ["$type", "bonus"] }, "$amount", 0] } },
          dividend: { $sum: { $cond: [{ $eq: ["$type", "dividend"] }, "$amount", 0] } },
          other: { $sum: { $cond: [{ $eq: ["$type", "other"] }, "$amount", 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlyTotals = raw.map((r) => ({
      month: r._id as string,
      total: r.total as number,
      salary: r.salary as number,
      bonus: r.bonus as number,
      dividend: r.dividend as number,
      other: r.other as number,
    }));

    const grandTotal = monthlyTotals.reduce((s, m) => s + m.total, 0);
    const numMonths = monthlyTotals.length;

    function shiftMonthBack12(m: string): string {
      const [y, mo] = m.split("-").map(Number);
      const shifted = new Date(y - 1, mo - 1, 1);
      return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
    }
    function shiftMonthForward12(m: string): string {
      const [y, mo] = m.split("-").map(Number);
      const shifted = new Date(y + 1, mo - 1, 1);
      return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
    }

    let priorYearTotals: Array<{ month: string; total: number }> = [];
    let yoyChange: number | null = null;

    if (from || to) {
      const priorMatch: Record<string, unknown> = {};
      const priorMonthRange: Record<string, string> = {};
      if (from) priorMonthRange.$gte = shiftMonthBack12(from);
      if (to) priorMonthRange.$lte = shiftMonthBack12(to);
      priorMatch.month = priorMonthRange;
      if (owner && owner !== "all") priorMatch.owner = owner;
      if (type && type !== "all") priorMatch.type = type;

      const priorRaw = await Income.aggregate([
        { $match: priorMatch },
        { $group: { _id: "$month", total: { $sum: "$amount" } } },
        { $sort: { _id: 1 } },
      ]);

      priorYearTotals = priorRaw.map((r) => ({
        month: shiftMonthForward12(r._id as string),
        total: r.total as number,
      }));

      const priorTotal = priorYearTotals.reduce((s, m) => s + m.total, 0);
      if (priorTotal > 0) {
        yoyChange = ((grandTotal - priorTotal) / priorTotal) * 100;
      }
    }

    const earliest = await Income.findOne({}).sort({ month: 1 }).select("month").lean();

    return success({
      monthlyTotals,
      priorYearTotals,
      grandTotal,
      avgMonthly: numMonths > 0 ? grandTotal / numMonths : 0,
      yoyChange,
      earliestMonth: (earliest as { month?: string } | null)?.month ?? null,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get income stats");
  }
}
