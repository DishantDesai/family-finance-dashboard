import type { Owner } from "@/lib/constants/enums";
import type { Category } from "@/features/categories/types/category.types";
import type { PaymentAccount } from "@/features/expenses/types/account.types";

export type ImportFileType = "csv" | "excel" | "pdf";
export type ImportBatchStatus = "mapping_required" | "ready" | "committed";
export type ImportRowStatus = "pending" | "confirmed" | "skipped";
export type ImportRowConfidence = "high" | "low";
export type ImportRowType = "expense" | "income";

export interface ImportColumnMapping {
  dateCol: string;
  descCol: string;
  amountCol?: string;
  debitCol?: string;
  creditCol?: string;
}

export interface ImportRow {
  _id: string;
  date: string;
  description: string;
  amount: number;
  type: ImportRowType;
  categoryId: Category | string | null;
  subcategory: string;
  owner: Owner | null;
  accountId: PaymentAccount | string | null;
  notes: string;
  confidence: ImportRowConfidence;
  possibleDuplicateOf: string | null;
  possibleDuplicateType: ImportRowType | null;
  likelyTransfer: boolean;
  status: ImportRowStatus;
}

export interface ImportBatch {
  _id: string;
  sourceFilename: string;
  fileType: ImportFileType;
  status: ImportBatchStatus;
  accountId: PaymentAccount | string | null;
  columnMapping: ImportColumnMapping | null;
  rawHeaders: string[];
  rawSampleRows: string[][];
  rows: ImportRow[];
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatchSummary {
  _id: string;
  sourceFilename: string;
  fileType: ImportFileType;
  status: ImportBatchStatus;
  createdAt: string;
  rowCount: number;
}

export interface ImportRowUpdate {
  categoryId?: string | null;
  subcategory?: string;
  owner?: Owner | null;
  accountId?: string | null;
  notes?: string;
  amount?: number;
  type?: ImportRowType;
  status?: ImportRowStatus;
}

export interface ImportCommitResult {
  expensesCreated: number;
  incomeCreated: number;
  skipped: number;
}
