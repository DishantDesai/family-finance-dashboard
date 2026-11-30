import { Schema, model, Document, Types } from "mongoose";
import { OWNERS, Owner } from "../config/constants";
import "./Category"; // Register schema for .populate()
import "./PaymentAccount"; // Register schema for .populate()

export type ImportFileType = "csv" | "excel" | "pdf";
export type ImportBatchStatus = "mapping_required" | "ready" | "committed";
export type ImportRowStatus = "pending" | "confirmed" | "skipped";
export type ImportRowConfidence = "high" | "low";
export type ImportRowType = "expense" | "income";

export interface IImportColumnMapping {
  dateCol: string;
  descCol: string;
  amountCol?: string;
  debitCol?: string;
  creditCol?: string;
}

export interface IImportRow {
  _id: Types.ObjectId;
  date: Date;
  description: string;
  amount: number;
  type: ImportRowType;
  categoryId: Types.ObjectId | null;
  subcategory: string;
  owner: Owner | null;
  accountId: Types.ObjectId | null;
  notes: string;
  confidence: ImportRowConfidence;
  possibleDuplicateOf: Types.ObjectId | null;
  possibleDuplicateType: ImportRowType | null;
  // True when a row parsed as income but its description looks like a credit card balance
  // payment (e.g. "PAYMENT - THANK YOU") rather than real income — defaults to skipped so it's
  // never silently counted as income.
  likelyTransfer: boolean;
  status: ImportRowStatus;
}

export interface IImportBatch extends Document {
  sourceFilename: string;
  fileType: ImportFileType;
  status: ImportBatchStatus;
  // Which of the user's accounts this statement belongs to — optional, but when set it (a) scopes
  // duplicate detection to that account instead of matching amount/date across every account, and
  // (b) pre-fills every row's accountId so the user doesn't have to set it per row. Overlapping
  // statement cycles (e.g. a card whose cycle runs 21st-to-21st) are the main reason this exists:
  // without account scoping, re-importing a cycle that re-covers days already entered manually
  // either produces false-negative dup checks (missed because a coincidental same-amount charge
  // on a *different* account sits closer in time) or false positives across unrelated accounts.
  accountId: Types.ObjectId | null;
  columnMapping: IImportColumnMapping | null;
  rawHeaders: string[];
  rawSampleRows: string[][];
  rows: Types.DocumentArray<IImportRow>;
  createdAt: Date;
  updatedAt: Date;
}

const ImportRowSchema = new Schema<IImportRow>(
  {
    date: { type: Date, required: true },
    description: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ["expense", "income"], required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    subcategory: { type: String, default: "" },
    owner: { type: String, enum: OWNERS, default: null },
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
    notes: { type: String, default: "" },
    confidence: { type: String, enum: ["high", "low"], default: "high" },
    possibleDuplicateOf: { type: Schema.Types.ObjectId, default: null },
    possibleDuplicateType: { type: String, enum: ["expense", "income"], default: null },
    likelyTransfer: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "confirmed", "skipped"], default: "pending" },
  },
  { _id: true },
);

const ImportColumnMappingSchema = new Schema<IImportColumnMapping>(
  {
    dateCol: { type: String, required: true },
    descCol: { type: String, required: true },
    amountCol: { type: String },
    debitCol: { type: String },
    creditCol: { type: String },
  },
  { _id: false },
);

const ImportBatchSchema = new Schema<IImportBatch>(
  {
    sourceFilename: { type: String, required: true },
    fileType: { type: String, enum: ["csv", "excel", "pdf"], required: true },
    status: {
      type: String,
      enum: ["mapping_required", "ready", "committed"],
      default: "mapping_required",
    },
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
    columnMapping: { type: ImportColumnMappingSchema, default: null },
    rawHeaders: { type: [String], default: [] },
    rawSampleRows: { type: [[String]], default: [] },
    rows: { type: [ImportRowSchema], default: [] },
  },
  { timestamps: true },
);

ImportBatchSchema.index({ status: 1, createdAt: -1 });

export const ImportBatch = model<IImportBatch>("ImportBatch", ImportBatchSchema);
