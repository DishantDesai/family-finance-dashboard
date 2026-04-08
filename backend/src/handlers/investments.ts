import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Investment } from "../models/Investment";

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { accountType, fromMonth, toMonth } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (accountType && accountType !== "all") filter.accountType = accountType;
    if (fromMonth || toMonth) {
      const monthFilter: Record<string, string> = {};
      if (fromMonth) monthFilter.$gte = fromMonth;
      if (toMonth) monthFilter.$lte = toMonth;
      filter.month = monthFilter;
    }
    const investments = await Investment.find(filter).sort({ month: -1, accountType: 1 }).lean();
    return success(investments);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch investments");
  }
}

export async function createSnapshot(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      accountType: string;
      month: string;
      balance: number;
      contribution?: number;
      withdrawals?: number;
      notes?: string;
    }>(event);
    const snapshot = await Investment.findOneAndUpdate(
      { accountType: body.accountType, month: body.month },
      body,
      { upsert: true, new: true }
    ).lean();
    return success(snapshot, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create investment snapshot");
  }
}

export async function updateSnapshot(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Record<string, unknown>>(event);
    const snapshot = await Investment.findByIdAndUpdate(id, body, { new: true }).lean();
    if (!snapshot) return error("Investment snapshot not found", 404);
    return success(snapshot);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update investment snapshot");
  }
}

export async function removeSnapshot(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const snapshot = await Investment.findByIdAndDelete(id);
    if (!snapshot) return error("Investment snapshot not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete investment snapshot");
  }
}

export async function getSummary() {
  try {
    await dbConnect();
    const latestByAccount = await Investment.aggregate([
      { $sort: { month: -1 } },
      { $group: { _id: "$accountType", latest: { $first: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$latest" } },
    ]);

    const totalPortfolio = latestByAccount.reduce((sum, inv) => sum + inv.balance, 0);

    const history = await Investment.aggregate([
      { $group: { _id: "$month", total: { $sum: "$balance" } } },
      { $sort: { _id: 1 } },
    ]);

    return success({ accounts: latestByAccount, totalPortfolio, history });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get investment summary");
  }
}
