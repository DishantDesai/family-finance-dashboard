import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { InvestmentGoal } from "../models/InvestmentGoal";
import { AccountType } from "../config/constants";

export async function getAll() {
  try {
    await dbConnect();
    const goals = await InvestmentGoal.find().sort({ accountType: 1 }).lean();
    return success(goals);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch investment goals"
    );
  }
}

export async function upsert(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      accountType: AccountType;
      targetAmount: number;
      targetDate: string;
      notes?: string;
    }>(event);
    const goal = await InvestmentGoal.findOneAndUpdate(
      { accountType: body.accountType },
      body,
      { upsert: true, new: true }
    ).lean();
    return success(goal, 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to upsert investment goal"
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const goal = await InvestmentGoal.findByIdAndDelete(id);
    if (!goal) return error("Investment goal not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete investment goal"
    );
  }
}
