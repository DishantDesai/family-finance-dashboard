import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Category } from "../models/Category";
import { DEFAULT_CATEGORIES } from "../config/constants";

export async function getAll() {
  try {
    await dbConnect();
    let cats = await Category.find().sort({ isDefault: -1, name: 1 }).lean();
    if (cats.length === 0) {
      const seeded = await Category.insertMany(
        DEFAULT_CATEGORIES.map((c) => ({ ...c, isDefault: true }))
      );
      cats = seeded.map((d) => d.toObject()) as typeof cats;
    }
    return success(cats);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch categories");
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<{ name: string; emoji: string; color: string; type?: string }>(event);
    const cat = await Category.create({ ...body, isDefault: false });
    return success(cat.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create category");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<Partial<{ name: string; emoji: string; color: string; type: string }>>(event);
    const cat = await Category.findByIdAndUpdate(id, body, { new: true }).lean();
    if (!cat) return error("Category not found", 404);
    return success(cat);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update category");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const cat = await Category.findById(id);
    if (!cat) return error("Category not found", 404);
    if (cat.isDefault) return error("Cannot delete default categories", 400);
    await cat.deleteOne();
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete category");
  }
}
