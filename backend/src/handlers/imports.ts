import { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { Types } from "mongoose";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { OWNERS } from "../config/constants";
import {
  ImportBatch,
  type IImportRow,
  type ImportFileType,
} from "../models/ImportBatch";
import { Expense } from "../models/Expense";
import { Income } from "../models/Income";
import "../models/Category"; // Register schema for .populate()
import "../models/PaymentAccount"; // Register schema for .populate()
import {
  autoDetectMapping,
  isMappingComplete,
  parseTabularFile,
  buildRowsFromMapping,
  parsePdfToRows,
  type ParsedTransactionRow,
} from "../utils/importParsing";

// Base64 length cap ≈ 5MB raw upload (base64 is ~4/3 the size of raw bytes).
const MAX_BASE64_LENGTH = 7_000_000;

const uploadSchema = z.object({
  filename: z.string().min(1),
  contentBase64: z.string().min(1).max(MAX_BASE64_LENGTH, "File too large (max ~5MB)"),
  fileType: z.enum(["csv", "excel", "pdf"]),
  // Which account this statement is for — optional, but strongly recommended when the user has
  // multiple accounts: it scopes duplicate detection to that account and pre-fills every row.
  accountId: z.string().nullable().optional(),
});

const mappingSchema = z.object({
  // Re-parsing needs the full file again — the batch only ever persisted a 5-row preview,
  // so the client resends the same content it already holds in memory from the upload step.
  contentBase64: z.string().min(1).max(MAX_BASE64_LENGTH, "File too large (max ~5MB)"),
  mapping: z.object({
    dateCol: z.string().min(1),
    descCol: z.string().min(1),
    amountCol: z.string().optional(),
    debitCol: z.string().optional(),
    creditCol: z.string().optional(),
  }),
});

const rowUpdateSchema = z.object({
  categoryId: z.string().nullable().optional(),
  subcategory: z.string().optional(),
  owner: z.enum(OWNERS).nullable().optional(),
  accountId: z.string().nullable().optional(),
  notes: z.string().optional(),
  amount: z.number().finite().positive("Amount must be greater than 0").max(100_000_000).optional(),
  type: z.enum(["expense", "income"]).optional(),
  status: z.enum(["pending", "confirmed", "skipped"]).optional(),
});

function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Overlapping statement cycles (e.g. a card whose cycle runs the 21st-to-21st) are the main
// duplicate source: a transaction from July 25th entered manually off last month's statement
// reappears verbatim on next month's statement covering July 21-Aug 21. Scoping to the account
// (when known) is what makes amount+date matching safe to rely on — without it, a coincidental
// same-amount charge on a *different* card within the window would also be flagged.
async function findPossibleDuplicate(
  date: Date,
  amount: number,
  accountId: Types.ObjectId | null,
): Promise<{ id: Types.ObjectId; type: "expense" | "income" } | null> {
  const from = new Date(date);
  from.setDate(from.getDate() - 3);
  const to = new Date(date);
  to.setDate(to.getDate() + 3);
  const amountRounded = Math.round(amount * 100) / 100;
  const filter: Record<string, unknown> = { date: { $gte: from, $lte: to }, amount: amountRounded };
  if (accountId) filter.accountId = accountId;

  const [exp, inc] = await Promise.all([
    Expense.findOne(filter).select("_id").lean(),
    Income.findOne(filter).select("_id").lean(),
  ]);
  if (exp) return { id: exp._id, type: "expense" };
  if (inc) return { id: inc._id, type: "income" };
  return null;
}

async function toStagedRows(
  parsed: ParsedTransactionRow[],
  accountId: Types.ObjectId | null,
): Promise<Partial<IImportRow>[]> {
  const rows: Partial<IImportRow>[] = [];
  for (const p of parsed) {
    if (!p.date || p.amount <= 0) {
      rows.push({
        date: p.date ?? new Date(),
        description: p.description,
        amount: p.amount,
        type: p.type,
        confidence: "low",
        // Likely-transfer rows default to skipped (never silently counted as income); a
        // duplicate hit does too (this is exactly the overlapping-statement-cycle scenario).
        // Either way the user has to actively un-skip to include it.
        status: p.likelyTransfer ? "skipped" : "pending",
        categoryId: null,
        owner: null,
        accountId,
        subcategory: "",
        notes: "",
        possibleDuplicateOf: null,
        possibleDuplicateType: null,
        likelyTransfer: p.likelyTransfer,
      });
      continue;
    }
    const dup = await findPossibleDuplicate(p.date, p.amount, accountId);
    rows.push({
      date: p.date,
      description: p.description,
      amount: p.amount,
      type: p.type,
      confidence: p.confidence,
      status: p.likelyTransfer || dup ? "skipped" : "pending",
      categoryId: null,
      owner: null,
      accountId,
      subcategory: "",
      notes: "",
      possibleDuplicateOf: dup?.id ?? null,
      possibleDuplicateType: dup?.type ?? null,
      likelyTransfer: p.likelyTransfer,
    });
  }
  return rows;
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const parsedBody = uploadSchema.safeParse(parseBody(event));
    if (!parsedBody.success) {
      return error(parsedBody.error.issues[0]?.message ?? "Invalid upload", 400);
    }
    const { filename, contentBase64, fileType, accountId: accountIdRaw } = parsedBody.data;
    const accountId = accountIdRaw ? new Types.ObjectId(accountIdRaw) : null;
    const buffer = Buffer.from(contentBase64, "base64");

    if (fileType === "pdf") {
      const parsedRows = await parsePdfToRows(buffer);
      const rows = await toStagedRows(parsedRows, accountId);
      const batch = await ImportBatch.create({
        sourceFilename: filename,
        fileType: fileType as ImportFileType,
        status: "ready",
        accountId,
        columnMapping: null,
        rawHeaders: [],
        rawSampleRows: [],
        rows,
      });
      return success(batch.toObject(), 201);
    }

    // CSV / Excel: attempt auto column mapping, else hand back for manual mapping.
    const { headers, rows: dataRows } = parseTabularFile(buffer);
    const detected = autoDetectMapping(headers);

    if (!isMappingComplete(detected)) {
      const batch = await ImportBatch.create({
        sourceFilename: filename,
        fileType: fileType as ImportFileType,
        status: "mapping_required",
        accountId,
        columnMapping: null,
        rawHeaders: headers,
        rawSampleRows: dataRows.slice(0, 5),
        rows: [],
      });
      return success(batch.toObject(), 201);
    }

    const parsedRows = buildRowsFromMapping(headers, dataRows, detected);
    const rows = await toStagedRows(parsedRows, accountId);
    const batch = await ImportBatch.create({
      sourceFilename: filename,
      fileType: fileType as ImportFileType,
      status: "ready",
      accountId,
      columnMapping: detected,
      rawHeaders: headers,
      rawSampleRows: dataRows.slice(0, 5),
      rows,
    });
    return success(batch.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to upload statement");
  }
}

export async function setMapping(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const batch = await ImportBatch.findById(id);
    if (!batch) return error("Import batch not found", 404);
    if (batch.fileType === "pdf") return error("PDF imports do not use column mapping", 400);

    const parsedBody = mappingSchema.safeParse(parseBody(event));
    if (!parsedBody.success) {
      return error(parsedBody.error.issues[0]?.message ?? "Invalid mapping", 400);
    }
    const { contentBase64, mapping } = parsedBody.data;

    if (!isMappingComplete(mapping)) {
      return error("Mapping must include a date and description column, plus either an amount column or both debit/credit columns", 400);
    }

    const buffer = Buffer.from(contentBase64, "base64");
    const { headers, rows: dataRows } = parseTabularFile(buffer);
    const parsedRows = buildRowsFromMapping(headers, dataRows, mapping);
    const rows = await toStagedRows(parsedRows, batch.accountId);

    batch.columnMapping = mapping;
    batch.rawHeaders = headers;
    batch.rawSampleRows = dataRows.slice(0, 5);
    batch.rows.splice(0, batch.rows.length);
    for (const r of rows) batch.rows.push(r as IImportRow);
    batch.status = "ready";
    await batch.save();

    return success(batch.toObject());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to apply mapping");
  }
}

export async function getOne(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const batch = await ImportBatch.findById(id)
      .populate("rows.categoryId", "name emoji color expenseType")
      .populate("rows.accountId", "name type emoji color lastFour")
      .lean();
    if (!batch) return error("Import batch not found", 404);
    return success(batch);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch import batch");
  }
}

export async function list() {
  try {
    await dbConnect();
    const batches = await ImportBatch.find({})
      .select("sourceFilename fileType status createdAt rows")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const summarized = batches.map((b) => ({
      _id: b._id,
      sourceFilename: b.sourceFilename,
      fileType: b.fileType,
      status: b.status,
      createdAt: b.createdAt,
      rowCount: b.rows.length,
    }));
    return success(summarized);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to list import batches");
  }
}

export async function updateRow(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const rowId = event.pathParameters?.rowId;
    if (!rowId) return error("rowId is required", 400);
    const batch = await ImportBatch.findById(id);
    if (!batch) return error("Import batch not found", 404);
    const row = batch.rows.id(rowId);
    if (!row) return error("Import row not found", 404);

    const parsedBody = rowUpdateSchema.safeParse(parseBody(event));
    if (!parsedBody.success) {
      return error(parsedBody.error.issues[0]?.message ?? "Invalid row update", 400);
    }
    const updates = parsedBody.data;

    if (updates.categoryId !== undefined) {
      row.categoryId = updates.categoryId
        ? new Types.ObjectId(updates.categoryId)
        : null;
    }
    if (updates.subcategory !== undefined) row.subcategory = updates.subcategory;
    if (updates.owner !== undefined) row.owner = updates.owner;
    if (updates.accountId !== undefined) {
      row.accountId = updates.accountId ? new Types.ObjectId(updates.accountId) : null;
    }
    if (updates.notes !== undefined) row.notes = updates.notes;
    if (updates.amount !== undefined) row.amount = Math.round(updates.amount * 100) / 100;
    if (updates.type !== undefined) row.type = updates.type;
    if (updates.status !== undefined) row.status = updates.status;

    await batch.save();
    return success(batch.toObject());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update import row");
  }
}

export async function commit(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const batch = await ImportBatch.findById(id);
    if (!batch) return error("Import batch not found", 404);
    if (batch.status === "committed") return error("Import batch already committed", 400);
    if (batch.status === "mapping_required") {
      return error("Import batch still needs column mapping", 400);
    }

    const committable = batch.rows.filter((r) => r.status !== "skipped");
    // Income docs have no categoryId field at all (see Income model) — only expense rows need one.
    const invalid = committable.filter(
      (r) => !r.owner || (r.type === "expense" && !r.categoryId),
    );
    if (invalid.length > 0) {
      return error(
        `${invalid.length} row(s) are missing a required field (owner, or category for expenses) — resolve them before committing`,
        400,
      );
    }

    const expenseDocs = committable
      .filter((r) => r.type === "expense")
      .map((r) => ({
        amount: r.amount,
        owner: r.owner,
        categoryId: r.categoryId,
        subcategory: r.subcategory,
        date: r.date,
        notes: r.notes,
        description: r.description,
        month: monthOf(r.date),
        accountId: r.accountId ?? undefined,
      }));
    const incomeDocs = committable
      .filter((r) => r.type === "income")
      .map((r) => ({
        amount: r.amount,
        owner: r.owner,
        type: "other" as const,
        source: r.description,
        date: r.date,
        notes: r.notes,
        month: monthOf(r.date),
        accountId: r.accountId ?? undefined,
      }));

    const [createdExpenses, createdIncome] = await Promise.all([
      expenseDocs.length ? Expense.insertMany(expenseDocs) : Promise.resolve([]),
      incomeDocs.length ? Income.insertMany(incomeDocs) : Promise.resolve([]),
    ]);

    for (const r of committable) r.status = "confirmed";
    batch.status = "committed";
    await batch.save();

    return success({
      expensesCreated: createdExpenses.length,
      incomeCreated: createdIncome.length,
      skipped: batch.rows.length - committable.length,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to commit import batch");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    const batch = await ImportBatch.findByIdAndDelete(id);
    if (!batch) return error("Import batch not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete import batch");
  }
}
