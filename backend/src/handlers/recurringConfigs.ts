import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import {
  RecurringConfig,
  RecurringEntryType,
  RecurringFrequency,
} from "../models/RecurringConfig";
import { computeNextRunDate } from "../utils/recurring";

interface CreateBody {
  accountId: string;
  entryType: RecurringEntryType;
  amount: number;
  frequency: RecurringFrequency;
  dayOfMonth?: number;
  dayOfWeek?: number;
  startDate: string;
  endDate?: string;
  notes?: string;
}

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { accountId, isActive } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = {};
    if (accountId) filter.accountId = accountId;
    if (isActive !== undefined) filter.isActive = isActive === "true";
    const configs = await RecurringConfig.find(filter)
      .sort({ nextRunDate: 1 })
      .lean();
    return success(configs);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch recurring configs"
    );
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<CreateBody>(event);

    if (
      !body.accountId ||
      !body.entryType ||
      body.amount === undefined ||
      !body.frequency ||
      !body.startDate
    ) {
      return error(
        "accountId, entryType, amount, frequency, startDate are required",
        400
      );
    }

    const start = new Date(body.startDate);
    if (Number.isNaN(start.getTime())) return error("Invalid startDate", 400);

    // If startDate is today or in the past, cron will pick it up on next run.
    // Otherwise wait until startDate.
    const nextRunDate = start;

    const config = await RecurringConfig.create({
      accountId: body.accountId,
      entryType: body.entryType,
      amount: body.amount,
      frequency: body.frequency,
      dayOfMonth: body.dayOfMonth,
      dayOfWeek: body.dayOfWeek,
      startDate: start,
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      nextRunDate,
      notes: body.notes ?? "",
      isActive: true,
    });

    return success(config.toObject(), 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to create recurring config"
    );
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Config id required", 400);
    const body = parseBody<Partial<CreateBody> & { isActive?: boolean }>(event);

    const updates: Record<string, unknown> = { ...body };
    if (body.startDate) updates.startDate = new Date(body.startDate);
    if (body.endDate) updates.endDate = new Date(body.endDate);

    // Recompute nextRunDate if scheduling fields change.
    const existing = await RecurringConfig.findById(id);
    if (!existing) return error("Recurring config not found", 404);

    if (
      body.frequency ||
      body.dayOfMonth !== undefined ||
      body.dayOfWeek !== undefined ||
      body.startDate
    ) {
      const freq = (body.frequency || existing.frequency) as RecurringFrequency;
      const dom =
        body.dayOfMonth !== undefined ? body.dayOfMonth : existing.dayOfMonth;
      const dow =
        body.dayOfWeek !== undefined ? body.dayOfWeek : existing.dayOfWeek;
      const anchor = body.startDate
        ? new Date(body.startDate)
        : existing.lastRunDate || existing.nextRunDate;
      // If we have a lastRunDate, advance from there; otherwise use the new startDate as-is.
      updates.nextRunDate = existing.lastRunDate
        ? computeNextRunDate(anchor, freq, dom, dow)
        : anchor;
    }

    const config = await RecurringConfig.findByIdAndUpdate(id, updates, {
      new: true,
    }).lean();
    if (!config) return error("Recurring config not found", 404);
    return success(config);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to update recurring config"
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Config id required", 400);
    const config = await RecurringConfig.findByIdAndDelete(id);
    if (!config) return error("Recurring config not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete recurring config"
    );
  }
}

export async function toggle(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Config id required", 400);
    const config = await RecurringConfig.findById(id);
    if (!config) return error("Recurring config not found", 404);
    config.isActive = !config.isActive;
    await config.save();
    return success(config.toObject());
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to toggle recurring config"
    );
  }
}
