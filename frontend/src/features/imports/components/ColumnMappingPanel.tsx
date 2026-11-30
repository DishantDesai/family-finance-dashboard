import { useState } from "react";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import type { ImportBatch, ImportColumnMapping } from "../types/import.types";

interface ColumnMappingPanelProps {
  batch: ImportBatch;
  onSubmit: (mapping: ImportColumnMapping) => void;
  submitting?: boolean;
}

export function ColumnMappingPanel({ batch, onSubmit, submitting }: ColumnMappingPanelProps) {
  const [dateCol, setDateCol] = useState("");
  const [descCol, setDescCol] = useState("");
  const [amountCol, setAmountCol] = useState("");
  const [debitCol, setDebitCol] = useState("");
  const [creditCol, setCreditCol] = useState("");

  const options = [
    { value: "", label: "-- none --" },
    ...batch.rawHeaders.map((h) => ({ value: h, label: h })),
  ];

  const canSubmit = dateCol && descCol && (amountCol || (debitCol && creditCol));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">
          Couldn't auto-detect all columns in "{batch.sourceFilename}"
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Match each field to a column from your file. Provide either an Amount column, or both
          Debit and Credit columns.
        </p>
      </div>

      {batch.rawSampleRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-100">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {batch.rawHeaders.map((h) => (
                  <th key={h} className="px-3 py-2 text-left font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batch.rawSampleRows.map((row, i) => (
                <tr key={i} className="border-t border-slate-100">
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Select label="Date column" options={options} value={dateCol} onChange={(e) => setDateCol(e.target.value)} />
        <Select label="Description column" options={options} value={descCol} onChange={(e) => setDescCol(e.target.value)} />
        <Select label="Amount column" options={options} value={amountCol} onChange={(e) => setAmountCol(e.target.value)} />
        <Select label="Debit column" options={options} value={debitCol} onChange={(e) => setDebitCol(e.target.value)} />
        <Select label="Credit column" options={options} value={creditCol} onChange={(e) => setCreditCol(e.target.value)} />
      </div>

      <Button
        disabled={!canSubmit || submitting}
        loading={submitting}
        onClick={() =>
          onSubmit({
            dateCol,
            descCol,
            amountCol: amountCol || undefined,
            debitCol: debitCol || undefined,
            creditCol: creditCol || undefined,
          })
        }
      >
        Parse with this mapping
      </Button>
    </div>
  );
}
