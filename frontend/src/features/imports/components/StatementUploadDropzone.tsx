import { useCallback, useRef, useState } from "react";
import { Upload, FileText, FileSpreadsheet, File as FileIcon } from "lucide-react";
import toast from "react-hot-toast";
import type { ImportFileType } from "../types/import.types";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB — mirrors the backend's base64 payload cap

interface StatementUploadDropzoneProps {
  onFileReady: (filename: string, contentBase64: string, fileType: ImportFileType) => void;
  disabled?: boolean;
}

function fileTypeFor(filename: string): ImportFileType | null {
  const ext = filename.toLowerCase().split(".").pop();
  if (ext === "csv") return "csv";
  if (ext === "xlsx" || ext === "xls") return "excel";
  if (ext === "pdf") return "pdf";
  return null;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the "data:<mime>;base64," prefix — backend expects raw base64.
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function StatementUploadDropzone({ onFileReady, disabled }: StatementUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      const fileType = fileTypeFor(file.name);
      if (!fileType) {
        toast.error("Unsupported file type — upload a CSV, Excel (.xlsx), or PDF statement");
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast.error("File is too large — max 5MB");
        return;
      }
      setIsReading(true);
      try {
        const base64 = await readAsBase64(file);
        onFileReady(file.name, base64, fileType);
      } catch {
        toast.error("Couldn't read that file");
      } finally {
        setIsReading(false);
      }
    },
    [onFileReady],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleFile(file);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      className={[
        "flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-12 text-center transition-colors cursor-pointer",
        isDragging
          ? "border-indigo-400 bg-indigo-50"
          : "border-slate-300 bg-white hover:border-indigo-300 hover:bg-slate-50",
        disabled ? "opacity-60 pointer-events-none" : "",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx,.xls,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
        disabled={disabled}
      />
      <div className="flex items-center gap-2 text-slate-400">
        <Upload className="w-6 h-6" />
      </div>
      <p className="text-sm font-medium text-slate-700">
        {isReading ? "Reading file..." : "Drop a statement here, or click to browse"}
      </p>
      <div className="flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <FileText className="w-3.5 h-3.5" /> CSV
        </span>
        <span className="flex items-center gap-1">
          <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
        </span>
        <span className="flex items-center gap-1">
          <FileIcon className="w-3.5 h-3.5" /> PDF
        </span>
      </div>
      <p className="text-xs text-slate-400">Max 5MB</p>
    </div>
  );
}
