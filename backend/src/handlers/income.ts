import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Income } from "../models/Income";

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month, owner, type } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (month) filter.month = month;
    if (owner && owner !== "all") filter.owner = owner;
    if (type && type !== "all") filter.type = type;
    const income = await Income.find(filter).sort({ date: -1 }).lean();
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
