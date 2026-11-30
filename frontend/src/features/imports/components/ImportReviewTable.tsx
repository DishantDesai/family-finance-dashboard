import { useState } from "react";
import { AlertTriangle, Columns3 } from "lucide-react";
import toast from "react-hot-toast";
import { CategoryPicker } from "@/shared/molecules/CategoryPicker/CategoryPicker";
import { Select } from "@/shared/atoms/Select/Select";
import { Input } from "@/shared/atoms/Input/Input";
import { Button } from "@/shared/atoms/Button/Button";
import { useAccounts } from "@/features/expenses/hooks/useAccounts";
import { OWNERS } from "@/lib/constants/enums";
import { useCommitImportBatch, useUpdateImportRow } from "../hooks/useImports";
import { useResizableColumns, type ResizableColumn } from "../hooks/useResizableColumns";
import type { ImportBatch, ImportRow } from "../types/import.types";

interface ImportReviewTableProps {
  batch: ImportBatch;
  onCommitted: () => void;
}

const COLUMNS = [
  { key: "date", label: "Date", defaultWidth: 120, minWidth: 90 },
  { key: "description", label: "Description", defaultWidth: 240, minWidth: 120 },
  { key: "amount", label: "Amount", defaultWidth: 130, minWidth: 100 },
  { key: "type", label: "Type", defaultWidth: 130, minWidth: 110 },
  { key: "owner", label: "Owner", defaultWidth: 140, minWidth: 110 },
  { key: "category", label: "Category", defaultWidth: 200, minWidth: 150 },
  { key: "account", label: "Account", defaultWidth: 170, minWidth: 120 },
  { key: "notes", label: "Notes", defaultWidth: 180, minWidth: 100 },
  { key: "actions", label: "", defaultWidth: 110, minWidth: 110, resizable: false },
] as const satisfies readonly ResizableColumn<string>[];

type ColumnKey = (typeof COLUMNS)[number]["key"];

function AmountCell({ row, batchId, disabled }: { row: ImportRow; batchId: string; disabled: boolean }) {
  const updateRow = useUpdateImportRow(batchId);
  const [draft, setDraft] = useState(row.amount.toFixed(2));
  const [prevAmount, setPrevAmount] = useState(row.amount);
  // Re-sync the draft when the server value changes (e.g. after a save or a refetch).
  if (prevAmount !== row.amount) {
    setPrevAmount(row.amount);
    setDraft(row.amount.toFixed(2));
  }

  const revert = () => setDraft(row.amount.toFixed(2));

  const save = () => {
    const value = Math.round(Number(draft) * 100) / 100;
    if (!draft.trim() || !Number.isFinite(value) || value <= 0) {
      toast.error("Amount must be a number greater than 0");
      revert();
      return;
    }
    if (value === row.amount) {
      revert();
      return;
    }
    updateRow.mutate(
      { rowId: row._id, updates: { amount: value } },
      {
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : "Failed to update amount");
          revert();
        },
      },
    );
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
        $
      </span>
      <Input
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0.01"
        aria-label="Amount"
        value={draft}
        disabled={disabled}
        className="pl-6 font-medium tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") {
            revert();
            // Defer blur so the reverted draft is what blur sees.
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
        }}
      />
    </div>
  );
}

function idOf(v: { _id: string } | string | null): string {
  if (!v) return "";
  return typeof v === "string" ? v : v._id;
}

function ReviewRow({ row, batchId }: { row: ImportRow; batchId: string }) {
  const updateRow = useUpdateImportRow(batchId);
  const { data: accounts } = useAccounts();
  const [notes, setNotes] = useState(row.notes);
  const isSkipped = row.status === "skipped";
  const flagged = row.likelyTransfer || Boolean(row.possibleDuplicateOf);
  // Dim ordinary skipped rows (the user chose to ignore them), but keep flagged rows (duplicate
  // or likely-transfer) visually prominent even while skipped by default — that state needs the
  // user's attention, not to fade away like a deliberate skip does.
  const dim = isSkipped && !flagged;

  return (
    <tr
      className={[
        "border-t border-slate-100",
        dim ? "opacity-40" : "",
        flagged ? "bg-amber-50" : "",
      ].join(" ")}
    >
      <td className="px-3 py-2 text-sm text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">
        {new Date(row.date).toLocaleDateString()}
        {row.confidence === "low" && (
          <span
            title="Low-confidence parse — double-check this row"
            className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-amber-400 align-middle"
          />
        )}
      </td>
      <td className="px-3 py-2 text-sm text-slate-700 overflow-hidden" title={row.description}>
        <div className="truncate">
          {row.description || <span className="text-slate-400 italic">no description</span>}
        </div>
        {row.possibleDuplicateOf && (
          <div className="flex items-center gap-1 mt-0.5 text-xs text-amber-700 font-medium">
            <AlertTriangle className="w-3 h-3" /> possible duplicate — excluded by default
          </div>
        )}
        {row.likelyTransfer && (
          <div className="flex items-center gap-1 mt-0.5 text-xs text-amber-700 font-medium">
            <AlertTriangle className="w-3 h-3" /> looks like a card payment, not income — excluded by default
          </div>
        )}
      </td>
      <td className="px-3 py-2">
        <AmountCell row={row} batchId={batchId} disabled={isSkipped} />
      </td>
      <td className="px-3 py-2">
        <Select
          value={row.type}
          disabled={isSkipped}
          aria-label="Type"
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
          ]}
          onChange={(e) =>
            updateRow.mutate({ rowId: row._id, updates: { type: e.target.value as "expense" | "income" } })
          }
        />
      </td>
      <td className="px-3 py-2">
        <Select
          value={row.owner ?? ""}
          disabled={isSkipped}
          aria-label="Owner"
          placeholder="Owner"
          options={OWNERS.map((o) => ({ value: o, label: o }))}
          onChange={(e) => updateRow.mutate({ rowId: row._id, updates: { owner: e.target.value as (typeof OWNERS)[number] } })}
        />
      </td>
      <td className="px-3 py-2">
        {row.type === "expense" ? (
          <CategoryPicker
            label=""
            selectedCategoryId={idOf(row.categoryId)}
            selectedSubcategory={row.subcategory}
            onSelect={(categoryId, subcategory) =>
              updateRow.mutate({ rowId: row._id, updates: { categoryId, subcategory } })
            }
          />
        ) : (
          <span className="text-xs text-slate-400">n/a for income</span>
        )}
      </td>
      <td className="px-3 py-2">
        <Select
          value={idOf(row.accountId)}
          disabled={isSkipped}
          placeholder="No account"
          aria-label="Account"
          options={(accounts ?? []).map((a) => ({ value: a._id, label: a.name }))}
          onChange={(e) =>
            updateRow.mutate({ rowId: row._id, updates: { accountId: e.target.value || null } })
          }
        />
      </td>
      <td className="px-3 py-2">
        <Input
          value={notes}
          disabled={isSkipped}
          placeholder="Notes"
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== row.notes) updateRow.mutate({ rowId: row._id, updates: { notes } });
          }}
        />
      </td>
      <td className="px-3 py-2">
        <Button
          variant={isSkipped ? "secondary" : "ghost"}
          size="sm"
          onClick={() =>
            updateRow.mutate({
              rowId: row._id,
              updates: { status: isSkipped ? "pending" : "skipped" },
            })
          }
        >
          {isSkipped ? "Undo skip" : "Skip"}
        </Button>
      </td>
    </tr>
  );
}

export function ImportReviewTable({ batch, onCommitted }: ImportReviewTableProps) {
  const commitBatch = useCommitImportBatch();
  const { widths, totalWidth, getHandleProps, resetAll } = useResizableColumns<ColumnKey>(
    "import-review-column-widths",
    COLUMNS,
  );

  const committable = batch.rows.filter((r) => r.status !== "skipped");
  const readyCount = committable.length;

  const handleCommit = async () => {
    try {
      const result = await commitBatch.mutateAsync(batch._id);
      toast.success(
        `Imported ${result.expensesCreated} expense(s) and ${result.incomeCreated} income row(s)`,
      );
      onCommitted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to commit import");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={resetAll} title="Reset column widths">
          <Columns3 className="w-4 h-4 mr-1" /> Reset columns
        </Button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="table-fixed text-sm" style={{ width: Math.max(totalWidth, 0) }}>
          <colgroup>
            {COLUMNS.map((c) => (
              <col key={c.key} style={{ width: widths[c.key] }} />
            ))}
          </colgroup>
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" className="relative px-3 py-2 text-left font-medium select-none">
                  <span className="block truncate">{c.label || "\u00a0"}</span>
                  {("resizable" in c ? c.resizable : true) !== false && (
                    <span
                      {...getHandleProps(c.key)}
                      title="Drag to resize · double-click to reset"
                      className="group absolute right-0 top-0 z-10 flex h-full w-3 cursor-col-resize touch-none justify-center outline-none"
                    >
                      <span className="h-full w-px bg-slate-200 transition-colors group-hover:w-0.5 group-hover:bg-indigo-400 group-focus-visible:w-0.5 group-focus-visible:bg-indigo-500 group-active:bg-indigo-500" />
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {batch.rows.map((row) => (
              <ReviewRow key={row._id} row={row} batchId={batch._id} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {readyCount} of {batch.rows.length} row(s) will be imported
        </p>
        <Button onClick={handleCommit} loading={commitBatch.isPending} disabled={readyCount === 0}>
          Commit {readyCount} transaction{readyCount === 1 ? "" : "s"}
        </Button>
      </div>
    </div>
  );
}
