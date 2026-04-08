import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Goal } from "../models/Goal";

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { status } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (status && status !== "all") filter.status = status;
    const goals = await Goal.find(filter).sort({ priority: 1, createdAt: 1 }).lean();
    return success(goals);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch goals");
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      name: string;
      targetAmount: number;
      savedAmount?: number;
      targetDate?: string;
      priority?: string;
      category?: string;
      emoji?: string;
      color?: string;
      notes?: string;
    }>(event);
    const goal = await Goal.create(body);
    return success(goal.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create goal");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Record<string, unknown>>(event);
    const goal = await Goal.findByIdAndUpdate(id, body, { new: true }).lean();
    if (!goal) return error("Goal not found", 404);
    return success(goal);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update goal");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const goal = await Goal.findByIdAndDelete(id);
    if (!goal) return error("Goal not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete goal");
  }
}
