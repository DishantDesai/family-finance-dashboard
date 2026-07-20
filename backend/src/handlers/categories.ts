import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { Category } from "../models/Category";
import { DEFAULT_CATEGORIES } from "../config/constants";

export async function getAll() {
  try {
    await dbConnect();

    // One-time, idempotent migration: backfill expenseType on legacy records
    // that predate the field, then reclassify the known discretionary defaults
    // as "want" so the 50/30/20 split works retroactively.
    await Category.updateMany(
      { expenseType: { $exists: false } },
      { $set: { expenseType: "need" } }
    );
    await Category.updateMany(
      { name: { $in: ["Dining", "Entertainment", "Shopping", "Other"] }, expenseType: { $ne: "want" } },
      { $set: { expenseType: "want" } }
    );
    // Migrate any legacy saving_investment tags → need (type removed from model)
    await Category.updateMany(
      { expenseType: "saving_investment" },
      { $set: { expenseType: "need" } }
    );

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
    const body = parseBody<{ name: string; emoji: string; color: string; type?: string; expenseType?: string }>(event);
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
    const body = parseBody<Partial<{ name: string; emoji: string; color: string; type: string; expenseType: string; excludeFromTotals: boolean }>>(event);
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

export async function addSubcategory(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const body = parseBody<{ name: string; emoji?: string }>(event);
    if (!body.name?.trim()) return error("Subcategory name is required", 400);

    const cat = await Category.findById(id);
    if (!cat) return error("Category not found", 404);

    const exists = cat.subcategories.some(
      (s) => s.name.toLowerCase() === body.name.trim().toLowerCase()
    );
    if (exists) return error("Subcategory already exists", 400);

    cat.subcategories.push({ name: body.name.trim(), emoji: body.emoji || "" });
    await cat.save();
    return success(cat.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to add subcategory");
  }
}

export async function removeSubcategory(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const subId = event.pathParameters?.subId;

    const cat = await Category.findById(id);
    if (!cat) return error("Category not found", 404);

    const subIndex = cat.subcategories.findIndex(
      (s) => (s as unknown as { _id: { toString(): string } })._id.toString() === subId
    );
    if (subIndex === -1) return error("Subcategory not found", 404);

    cat.subcategories.splice(subIndex, 1);
    await cat.save();
    return success(cat.toObject());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to remove subcategory");
  }
}

export async function updateSubcategory(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const subId = event.pathParameters?.subId;
    const body = parseBody<Partial<{ name: string; emoji: string }>>(event);

    const cat = await Category.findById(id);
    if (!cat) return error("Category not found", 404);

    const sub = cat.subcategories.find(
      (s) => (s as unknown as { _id: { toString(): string } })._id.toString() === subId
    );
    if (!sub) return error("Subcategory not found", 404);

    if (body.name !== undefined) sub.name = body.name.trim();
    if (body.emoji !== undefined) sub.emoji = body.emoji;
    await cat.save();
    return success(cat.toObject());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update subcategory");
  }
}
