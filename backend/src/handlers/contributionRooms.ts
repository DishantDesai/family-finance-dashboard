import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { ContributionRoom } from "../models/ContributionRoom";
import { AccountType } from "../config/constants";

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { year } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (year) filter.year = Number(year);
    const rooms = await ContributionRoom.find(filter)
      .sort({ year: -1, accountType: 1 })
      .lean();
    return success(rooms);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch contribution rooms"
    );
  }
}

export async function upsert(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{
      accountType: AccountType;
      year: number;
      annualLimit: number;
      cumulativeRoom: number;
    }>(event);
    const room = await ContributionRoom.findOneAndUpdate(
      { accountType: body.accountType, year: body.year },
      body,
      { upsert: true, new: true }
    ).lean();
    return success(room, 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to upsert contribution room"
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const room = await ContributionRoom.findByIdAndDelete(id);
    if (!room) return error("Contribution room not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete contribution room"
    );
  }
}
