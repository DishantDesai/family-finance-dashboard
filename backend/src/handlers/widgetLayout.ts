import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { WidgetLayout, type IWidgetLayoutEntry } from "../models/WidgetLayout";

function isValidLayout(layout: unknown): layout is IWidgetLayoutEntry[] {
  return (
    Array.isArray(layout) &&
    layout.every(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        typeof (entry as IWidgetLayoutEntry).id === "string" &&
        typeof (entry as IWidgetLayoutEntry).visible === "boolean",
    )
  );
}

export async function getLayout(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const gridKey = event.pathParameters?.gridKey;
    if (!gridKey) return error("gridKey is required", 400);

    const doc = await WidgetLayout.findOne({ gridKey }).lean();
    return success(doc ? doc.layout : null);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get widget layout");
  }
}

export async function setLayout(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const gridKey = event.pathParameters?.gridKey;
    if (!gridKey) return error("gridKey is required", 400);

    const body = parseBody<{ layout: unknown }>(event);
    if (!isValidLayout(body.layout)) {
      return error("layout must be an array of { id: string, visible: boolean }", 400);
    }

    const doc = await WidgetLayout.findOneAndUpdate(
      { gridKey },
      { gridKey, layout: body.layout },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    return success(doc.layout, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to save widget layout");
  }
}

export async function resetLayout(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const gridKey = event.pathParameters?.gridKey;
    if (!gridKey) return error("gridKey is required", 400);

    await WidgetLayout.deleteOne({ gridKey });
    return success({ reset: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to reset widget layout");
  }
}
