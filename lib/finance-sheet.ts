import type { PoLine, PoSummary } from "@/lib/project-documents";
import type {
  FinanceInvoice,
  FinanceReceipt,
  ProjectFinance,
} from "@/lib/project-finance";

/**
 * Finance tab layout (Google Sheets, tab "Finance", header row 1):
 *   A Project ID | B Type | C Ref | D Date | E Description | F Qty
 *   G Rate | H Basic | I GST | J Total | K Amount | L Entered By | M Entered At
 *
 * Types:
 *   PO       - one row per purchase order (Ref = PO number, H/I/J = basic/gst/total)
 *   PO Line  - one row per PO line item (Ref = PO number, E = description, F/G/K = qty/rate/amount)
 *   Invoice  - one row per raised invoice (Ref = invoice number, H/I/J = basic/gst/total)
 *   Receipt  - one row per payment received (D = date, K = amount)
 */
export const FINANCE_HEADER = [
  "Project ID",
  "Type",
  "Ref",
  "Date",
  "Description",
  "Qty",
  "Rate",
  "Basic",
  "GST",
  "Total",
  "Amount",
  "Entered By",
  "Entered At",
];

export const FINANCE_RANGE = "Finance!A2:M";

function num(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

/**
 * Sheets returns dates as serial numbers (days since 1899-12-30) when read
 * with UNFORMATTED_VALUE. Convert those to YYYY-MM-DD so the finance cards
 * show real dates instead of 46043.
 */
function sheetDate(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    const ms = Math.round((v - 25569) * 86400 * 1000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  const iso = s.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return s;
}

/** Flatten one project's finance into Finance tab rows. */
export function financeToRows(
  finance: ProjectFinance,
  enteredBy: string,
  enteredAt: string,
): unknown[][] {
  const rows: unknown[][] = [];
  const base = [finance.projectId, "", "", "", "", "", "", "", "", "", "", enteredBy, enteredAt];

  if (finance.po) {
    rows.push([
      ...base.slice(0, 1),
      "PO",
      finance.po.number,
      finance.po.date,
      "",
      "",
      "",
      finance.po.basic,
      finance.po.gst,
      finance.po.total,
      "",
      enteredBy,
      enteredAt,
    ]);
    for (const l of finance.po.lines) {
      rows.push([
        finance.projectId,
        "PO Line",
        finance.po.number,
        finance.po.date,
        l.description,
        l.qty,
        l.rate,
        "",
        "",
        "",
        l.amount,
        enteredBy,
        enteredAt,
      ]);
    }
  }

  for (const inv of finance.invoices) {
    const gst = Math.round(inv.basic * 0.18);
    rows.push([
      finance.projectId,
      "Invoice",
      inv.number,
      inv.date,
      "",
      "",
      "",
      inv.basic,
      gst,
      inv.basic + gst,
      "",
      enteredBy,
      enteredAt,
    ]);
  }

  for (const r of finance.receipts) {
    rows.push([
      finance.projectId,
      "Receipt",
      r.id,
      r.date,
      "",
      "",
      "",
      "",
      "",
      "",
      r.amount,
      enteredBy,
      enteredAt,
    ]);
  }

  return rows;
}

/** Rebuild one project's finance from Finance tab rows. */
export function rowsToFinance(
  projectId: string,
  rows: unknown[][],
): ProjectFinance {
  let po: PoSummary | null = null;
  const lines: PoLine[] = [];
  const invoices: FinanceInvoice[] = [];
  const receipts: FinanceReceipt[] = [];

  for (const v of rows) {
    if (str(v[0]) !== projectId) continue;
    const type = str(v[1]);
    const ref = str(v[2]);
    const date = sheetDate(v[3]);

    if (type === "PO") {
      po = {
        number: ref,
        date,
        basic: num(v[7]),
        gst: num(v[8]),
        total: num(v[9]),
        lines: [],
      };
    } else if (type === "PO Line") {
      lines.push({
        description: str(v[4]),
        qty: str(v[5]),
        rate: num(v[6]),
        amount: num(v[10]),
      });
    } else if (type === "Invoice") {
      invoices.push({
        id: `INV-${ref}-${date}`,
        number: ref,
        date,
        basic: num(v[7]),
      });
    } else if (type === "Receipt") {
      receipts.push({
        id: ref || `RCP-${date}-${num(v[10])}`,
        date,
        amount: num(v[10]),
      });
    }
  }

  if (po) po.lines = lines;
  return { projectId, po, invoices, receipts };
}

/** True when the project has no finance rows at all. */
export function isEmptyFinance(f: ProjectFinance): boolean {
  return !f.po && f.invoices.length === 0 && f.receipts.length === 0;
}
