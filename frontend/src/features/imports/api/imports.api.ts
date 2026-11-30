import { apiClient } from "@/lib/api/client";
import type {
  ImportBatch,
  ImportBatchSummary,
  ImportColumnMapping,
  ImportCommitResult,
  ImportFileType,
  ImportRowUpdate,
} from "../types/import.types";

export async function uploadStatement(
  filename: string,
  contentBase64: string,
  fileType: ImportFileType,
  accountId: string | null,
): Promise<ImportBatch> {
  const res = await apiClient.post<{ data: ImportBatch }>("/imports", {
    filename,
    contentBase64,
    fileType,
    accountId,
  });
  return res.data.data;
}

export async function submitColumnMapping(
  id: string,
  contentBase64: string,
  mapping: ImportColumnMapping,
): Promise<ImportBatch> {
  const res = await apiClient.put<{ data: ImportBatch }>(`/imports/${id}/mapping`, {
    contentBase64,
    mapping,
  });
  return res.data.data;
}

export async function getImportBatch(id: string): Promise<ImportBatch> {
  const res = await apiClient.get<{ data: ImportBatch }>(`/imports/${id}`);
  return res.data.data;
}

export async function listImportBatches(): Promise<ImportBatchSummary[]> {
  const res = await apiClient.get<{ data: ImportBatchSummary[] }>("/imports");
  return res.data.data;
}

export async function updateImportRow(
  batchId: string,
  rowId: string,
  updates: ImportRowUpdate,
): Promise<ImportBatch> {
  const res = await apiClient.patch<{ data: ImportBatch }>(
    `/imports/${batchId}/rows/${rowId}`,
    updates,
  );
  return res.data.data;
}

export async function commitImportBatch(id: string): Promise<ImportCommitResult> {
  const res = await apiClient.post<{ data: ImportCommitResult }>(`/imports/${id}/commit`);
  return res.data.data;
}

export async function deleteImportBatch(id: string): Promise<void> {
  await apiClient.delete(`/imports/${id}`);
}
