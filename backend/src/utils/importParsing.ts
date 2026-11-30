import * as XLSX from "xlsx";
import type { IImportColumnMapping, ImportRowConfidence, ImportRowType } from "../models/ImportBatch";

// pdf-parse (via pdfjs-dist) references DOMMatrix even for text-only extraction — Node has no
// such global, so it must be polyfilled before pdf-parse is loaded. @napi-rs/canvas (already a
// transitive dependency of pdf-parse) provides a compatible implementation. Plain `require()`
// (not `import`) is deliberate here: ESM `import` statements get hoisted above this file's own
// code by the bundler, which would run the polyfill assignment after pdf-parse has already
// checked for DOMMatrix and thrown.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DOMMatrix } = require("@napi-rs/canvas") as { DOMMatrix: unknown };
if (!("DOMMatrix" in globalThis)) {
  (globalThis as unknown as { DOMMatrix: unknown }).DOMMatrix = DOMMatrix;
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require("pdf-parse") as typeof import("pdf-parse");

export interface ParsedTabular {
  headers: string[];
  rows: string[][];
}

export interface ParsedTransactionRow {
  date: Date | null;
  description: string;
  amount: number;
  type: ImportRowType;
  confidence: ImportRowConfidence;
  likelyTransfer: boolean;
}

// A negative amount / credit-column entry on a credit card statement is usually a payment made
// toward the balance (from the linked bank account), not new income — e.g. "PAYMENT - THANK YOU",
// "AUTOPAY", "ONLINE PAYMENT". These match specific bill-payment phrasing (not bare "payment",
// which would also catch legitimate income like "PAYMENT FROM CLIENT").
const CARD_PAYMENT_REGEX =
  /(auto[\s-]?pay|payment\s*[-–—]?\s*thank\s*you|thank\s*you\s*for\s*your\s*payment|(online|web|mobile|bill|internet|direct\s*debit|cardmember)\s*payment|payment\s*received|balance\s*transfer)/i;

function isLikelyCardPayment(description: string): boolean {
  return CARD_PAYMENT_REGEX.test(description);
}

const DATE_KEYWORDS = ["transaction date", "posted date", "date"];
const DESC_KEYWORDS = ["description", "merchant", "payee", "narrative", "details", "desc"];
const AMOUNT_KEYWORDS = ["amount", "value"];
const DEBIT_KEYWORDS = ["debit", "withdrawal", "charge"];
const CREDIT_KEYWORDS = ["credit", "deposit", "payment"];

function findColumn(headers: string[], keywords: string[]): string | undefined {
  const lower = headers.map((h) => h.toLowerCase());
  for (const kw of keywords) {
    const idx = lower.findIndex((h) => h.includes(kw));
    if (idx !== -1) return headers[idx];
  }
  return undefined;
}

export function autoDetectMapping(headers: string[]): Partial<IImportColumnMapping> {
  return {
    dateCol: findColumn(headers, DATE_KEYWORDS),
    descCol: findColumn(headers, DESC_KEYWORDS),
    amountCol: findColumn(headers, AMOUNT_KEYWORDS),
    debitCol: findColumn(headers, DEBIT_KEYWORDS),
    creditCol: findColumn(headers, CREDIT_KEYWORDS),
  };
}

export function isMappingComplete(
  m: Partial<IImportColumnMapping>,
): m is IImportColumnMapping {
  return !!m.dateCol && !!m.descCol && (!!m.amountCol || (!!m.debitCol && !!m.creditCol));
}

export function parseTabularFile(buffer: Buffer): ParsedTabular {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const ws = wb.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: "",
    raw: false,
  });
  if (aoa.length === 0) return { headers: [], rows: [] };
  const headers = (aoa[0] as unknown[]).map((h) => String(h ?? "").trim());
  const rows = aoa
    .slice(1)
    .filter((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => headers.map((_, i) => String((r as unknown[])[i] ?? "").trim()));
  return { headers, rows };
}

function safeAmount(v: string): number {
  const cleaned = (v || "").replace(/[^0-9.\-]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

const MONTH_ABBREVIATIONS = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

/**
 * Maps month abbreviation → year, built from full "Mon D, YYYY" dates found elsewhere in a PDF
 * statement (e.g. "Statement Period Jun 6, 2026 - Jul 5, 2026"). Needed because transaction rows
 * on these statements give only "Jun 14" with no year, and `new Date("Jun 14")` silently resolves
 * to 2001 (a long-standing JS Date quirk) instead of throwing.
 */
function extractMonthYearMap(text: string): Map<string, number> {
  const map = new Map<string, number>();
  const regex = /\b([A-Za-z]{3,9})\.?\s+\d{1,2},?\s+(\d{4})\b/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text))) {
    const monthAbbrev = m[1].slice(0, 3).toLowerCase();
    if (MONTH_ABBREVIATIONS.includes(monthAbbrev)) {
      map.set(monthAbbrev, Number(m[2]));
    }
  }
  return map;
}

function parseFlexibleDate(raw: string, monthYearMap?: Map<string, number>): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();

  const monthDayMatch = trimmed.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})$/);
  if (monthDayMatch) {
    const [, monAbbrevRaw, dayStr] = monthDayMatch;
    const monAbbrev = monAbbrevRaw.toLowerCase();
    const monthIdx = MONTH_ABBREVIATIONS.indexOf(monAbbrev);
    if (monthIdx !== -1) {
      const year = monthYearMap?.get(monAbbrev) ?? new Date().getFullYear();
      const d = new Date(year, monthIdx, Number(dayStr));
      if (!isNaN(d.getTime())) return d;
    }
  }

  const iso = new Date(trimmed);
  if (!isNaN(iso.getTime())) return iso;
  const m = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const [, a, b, yRaw] = m;
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    // North American bank exports are MM/DD/YYYY.
    const d = new Date(Number(y), Number(a) - 1, Number(b));
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

export function buildRowsFromMapping(
  headers: string[],
  dataRows: string[][],
  mapping: IImportColumnMapping,
): ParsedTransactionRow[] {
  const idx = (col?: string) => (col ? headers.indexOf(col) : -1);
  const dateIdx = idx(mapping.dateCol);
  const descIdx = idx(mapping.descCol);
  const amountIdx = idx(mapping.amountCol);
  const debitIdx = idx(mapping.debitCol);
  const creditIdx = idx(mapping.creditCol);

  return dataRows.map((row) => {
    const date = dateIdx >= 0 ? parseFlexibleDate(row[dateIdx]) : null;
    const description = descIdx >= 0 ? row[descIdx] : "";

    let amount = 0;
    let type: ImportRowType = "expense";
    if (amountIdx >= 0) {
      const n = safeAmount(row[amountIdx]);
      amount = Math.abs(n);
      // Single signed amount column: negative = money in (income), positive = money out (expense).
      type = n < 0 ? "income" : "expense";
    } else {
      const debitVal = debitIdx >= 0 ? safeAmount(row[debitIdx]) : 0;
      const creditVal = creditIdx >= 0 ? safeAmount(row[creditIdx]) : 0;
      if (debitVal > 0) {
        amount = debitVal;
        type = "expense";
      } else if (creditVal > 0) {
        amount = creditVal;
        type = "income";
      }
    }

    const confidence: ImportRowConfidence = date && amount > 0 ? "high" : "low";
    const likelyTransfer = type === "income" && isLikelyCardPayment(description);
    return { date, description, amount, type, confidence, likelyTransfer };
  });
}

const PDF_LINE_REGEX =
  /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|[A-Za-z]{3}\s+\d{1,2})\s+(.+?)\s+-?\$?(-?[\d,]+\.\d{2})$/;

function parseGenericPdfRows(
  lines: string[],
  monthYearMap: Map<string, number>,
): ParsedTransactionRow[] {
  const rows: ParsedTransactionRow[] = [];
  for (const line of lines) {
    const m = line.match(PDF_LINE_REGEX);
    if (!m) continue;
    const [, dateStr, desc, amtStr] = m;
    const date = parseFlexibleDate(dateStr, monthYearMap);
    const amt = safeAmount(amtStr);
    const type: ImportRowType = amt < 0 ? "income" : "expense";
    const description = desc.trim();
    rows.push({
      date,
      description,
      amount: Math.abs(amt),
      type,
      // PDF text extraction is a line-based heuristic, never treated as high confidence.
      confidence: "low",
      likelyTransfer: type === "income" && isLikelyCardPayment(description),
    });
  }
  return rows;
}

// Scotiabank credit card statements lay each transaction out as:
//   "<ref#> <trans date> <post date> <details> <amount>[-]"
// e.g. "002 Jun 14 Jun 15 UBER CANADA/UBEREATS TORONTO ON 25.95"
// A trailing "-" (no space) marks a credit/refund rather than a leading "-" like the generic
// format, and long merchant names sometimes wrap onto the following one or two lines before the
// amount appears — both of which the generic AMEX-style regex above can't handle.
const SCOTIA_START_REGEX = /^\d{1,4}\s+([A-Za-z]{3}\s+\d{1,2})\s+[A-Za-z]{3}\s+\d{1,2}\s+(.+)$/;
const SCOTIA_TRAILING_AMOUNT_REGEX = /([\d,]+\.\d{2})\s*(-)?\s*$/;
const SCOTIA_STOP_REGEX = /^(sub-total|continued on|interest charges|as per your)/i;

function parseScotiaPdfRows(
  lines: string[],
  monthYearMap: Map<string, number>,
): ParsedTransactionRow[] {
  const rows: ParsedTransactionRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const startMatch = lines[i].match(SCOTIA_START_REGEX);
    if (!startMatch) {
      i++;
      continue;
    }
    const [, transDateStr, rest] = startMatch;

    let buffer = rest;
    let amountMatch = buffer.match(SCOTIA_TRAILING_AMOUNT_REGEX);
    let consumed = 1;
    // Wrapped merchant names push the amount onto a following line — keep merging until we find
    // it, hit the next transaction, or hit a summary/footer line.
    while (!amountMatch && consumed <= 3 && i + consumed < lines.length) {
      const nextLine = lines[i + consumed];
      if (SCOTIA_START_REGEX.test(nextLine) || SCOTIA_STOP_REGEX.test(nextLine)) break;
      buffer += ` ${nextLine}`;
      amountMatch = buffer.match(SCOTIA_TRAILING_AMOUNT_REGEX);
      consumed++;
    }

    if (amountMatch) {
      const description = buffer.slice(0, amountMatch.index).trim();
      const amt = safeAmount(amountMatch[1]);
      const isCredit = Boolean(amountMatch[2]);
      const type: ImportRowType = isCredit ? "income" : "expense";
      rows.push({
        date: parseFlexibleDate(transDateStr, monthYearMap),
        description,
        amount: Math.abs(amt),
        type,
        confidence: "low",
        likelyTransfer: type === "income" && isLikelyCardPayment(description),
      });
      i += consumed;
    } else {
      i++;
    }
  }
  return rows;
}

export async function parsePdfToRows(buffer: Buffer): Promise<ParsedTransactionRow[]> {
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  const lines = result.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const monthYearMap = extractMonthYearMap(result.text);

  // The two formats' line shapes never overlap (Scotia lines start with a numeric ref code, which
  // the generic date-first regex never matches), so running both and concatenating is safe.
  return [
    ...parseGenericPdfRows(lines, monthYearMap),
    ...parseScotiaPdfRows(lines, monthYearMap),
  ];
}
