import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { PaymentAccount } from "../models/PaymentAccount";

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
