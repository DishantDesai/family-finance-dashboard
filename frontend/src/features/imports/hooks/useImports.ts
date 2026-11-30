import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import {
  commitImportBatch,
  deleteImportBatch,
  getImportBatch,
  listImportBatches,
  submitColumnMapping,
  updateImportRow,
  uploadStatement,
} from "../api/imports.api";
import type { ImportColumnMapping, ImportFileType, ImportRowUpdate } from "../types/import.types";

export function useImportBatches() {
  return useQuery({
    queryKey: QUERY_KEYS.importBatches(),
    queryFn: listImportBatches,
  });
}

export function useImportBatch(id: string | null) {
  return useQuery({
    queryKey: QUERY_KEYS.importBatch(id ?? ""),
    queryFn: () => getImportBatch(id as string),
    enabled: Boolean(id),
  });
}

export function useUploadStatement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      filename,
      contentBase64,
      fileType,
      accountId,
    }: {
      filename: string;
      contentBase64: string;
      fileType: ImportFileType;
      accountId: string | null;
    }) => uploadStatement(filename, contentBase64, fileType, accountId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.importBatches() });
    },
  });
}

export function useSubmitColumnMapping() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      contentBase64,
      mapping,
    }: {
      id: string;
      contentBase64: string;
      mapping: ImportColumnMapping;
    }) => submitColumnMapping(id, contentBase64, mapping),
    onSuccess: (batch) => {
      queryClient.setQueryData(QUERY_KEYS.importBatch(batch._id), batch);
    },
  });
}

export function useUpdateImportRow(batchId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rowId, updates }: { rowId: string; updates: ImportRowUpdate }) =>
      updateImportRow(batchId, rowId, updates),
    onSuccess: (batch) => {
      queryClient.setQueryData(QUERY_KEYS.importBatch(batch._id), batch);
    },
  });
}

export function useCommitImportBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => commitImportBatch(id),
    onSuccess: (_result, id) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.importBatch(id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.importBatches() });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["income"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteImportBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteImportBatch(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.importBatch(id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.importBatches() });
    },
  });
}
