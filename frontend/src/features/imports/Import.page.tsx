import { useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { Button } from "@/shared/atoms/Button/Button";
import { Spinner } from "@/shared/atoms/Spinner/Spinner";
import { Select } from "@/shared/atoms/Select/Select";
import { useAccounts } from "@/features/expenses/hooks/useAccounts";
import { StatementUploadDropzone } from "./components/StatementUploadDropzone";
import { ColumnMappingPanel } from "./components/ColumnMappingPanel";
import { ImportReviewTable } from "./components/ImportReviewTable";
import {
  useDeleteImportBatch,
  useImportBatch,
  useSubmitColumnMapping,
  useUploadStatement,
} from "./hooks/useImports";
import type { ImportFileType } from "./types/import.types";

export function ImportPage() {
  const [accountId, setAccountId] = useState<string>("");
  const [batchId, setBatchId] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<{
    filename: string;
    contentBase64: string;
    fileType: ImportFileType;
  } | null>(null);
  const [committedSummary, setCommittedSummary] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const { data: accounts } = useAccounts();
  const uploadStatement = useUploadStatement();
  const submitMapping = useSubmitColumnMapping();
  const { data: batch, isLoading } = useImportBatch(batchId);
  const deleteBatch = useDeleteImportBatch();

  const handleFileReady = async (
    filename: string,
    contentBase64: string,
    fileType: ImportFileType,
  ) => {
    setPendingFile({ filename, contentBase64, fileType });
    try {
      const created = await uploadStatement.mutateAsync({
        filename,
        contentBase64,
        fileType,
        accountId: accountId || null,
      });
      setBatchId(created._id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload statement");
    }
  };

  const reset = () => {
    setBatchId(null);
    setPendingFile(null);
    setCommittedSummary(null);
  };

  // Only an in-progress batch can be cancelled — a committed one already created transactions.
  const canCancel =
    !committedSummary && (batch?.status === "mapping_required" || batch?.status === "ready");

  const handleCancelImport = async () => {
    if (!batchId) return;
    try {
      await deleteBatch.mutateAsync(batchId);
      toast.success("Import cancelled — nothing was added");
      setConfirmCancel(false);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel import");
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Import statement</h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload a credit card or bank statement (CSV, Excel, or PDF) and fill in whatever's
            missing before it's added to your transactions.
          </p>
        </div>
        {canCancel && (
          <Button variant="secondary" size="sm" onClick={() => setConfirmCancel(true)} className="shrink-0">
            <X className="w-4 h-4 mr-1" /> Cancel import
          </Button>
        )}
      </div>

      {!batchId && (
        <div className="space-y-4">
          <div className="max-w-xs">
            <Select
              label="Which account is this statement for?"
              placeholder="Not sure / mixed"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              options={(accounts ?? []).map((a) => ({ value: a._id, label: a.name }))}
            />
            <p className="text-xs text-slate-400 mt-1">
              Helps catch duplicates against transactions already on this account — e.g. a
              statement cycle that re-covers days you already entered manually.
            </p>
          </div>
          <StatementUploadDropzone onFileReady={handleFileReady} disabled={uploadStatement.isPending} />
        </div>
      )}

      {batchId && isLoading && (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      )}

      {batch && batch.status === "mapping_required" && pendingFile && (
        <ColumnMappingPanel
          batch={batch}
          submitting={submitMapping.isPending}
          onSubmit={async (mapping) => {
            try {
              await submitMapping.mutateAsync({
                id: batch._id,
                contentBase64: pendingFile.contentBase64,
                mapping,
              });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Failed to apply mapping");
            }
          }}
        />
      )}

      {batch && batch.status === "ready" && (
        <ImportReviewTable
          batch={batch}
          onCommitted={() => setCommittedSummary(batch.sourceFilename)}
        />
      )}

      {(batch?.status === "committed" || committedSummary) && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center space-y-3">
          <p className="text-emerald-800 font-medium">
            Import from "{committedSummary ?? batch?.sourceFilename}" complete.
          </p>
          <Button onClick={reset}>Import another statement</Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this import?"
        message={`All edits to "${batch?.sourceFilename ?? "this statement"}" will be discarded and no transactions will be added. You can upload the file again later.`}
        confirmLabel="Cancel import"
        cancelLabel="Keep editing"
        loading={deleteBatch.isPending}
        onConfirm={handleCancelImport}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
