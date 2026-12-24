import type { Transaction } from "@/types";

/**
 * What an Income entry represents.
 *
 * The dashboard has three money buckets: Amount received (money in), Invoice
 * raised (billed to the client) and PO (order value). An Income entry carries
 * its bucket as a `kind:` tag in Remarks, the same way the API already stores
 * its `idem:` tag. Entries written before this existed default to
 * "Amount received", which is what an Income entry always meant.
 */
export type IncomeKind = "Amount received" | "Invoice raised" | "PO";

export const INCOME_KINDS: IncomeKind[] = [
  "Amount received",
  "Invoice raised",
  "PO",
];

const TAG = /kind:\s*(amount\s+received|invoice\s+raised|po)\b/i;

export function incomeKindOf(t: Pick<Transaction, "transactionType" | "remarks">): IncomeKind | null {
  if (t.transactionType !== "Income") return null;
  const m = TAG.exec(t.remarks ?? "");
  if (!m) return "Amount received";
  const raw = m[1].toLowerCase().replace(/\s+/g, " ");
  if (raw === "invoice raised") return "Invoice raised";
  if (raw === "po") return "PO";
  return "Amount received";
}

/** Sum Income transactions per bucket for one project's rows. */
export function incomeTotals(rows: Transaction[]): {
  received: number;
  invoiced: number;
  po: number;
  receivedRows: { date: string; amount: number; payee: string }[];
} {
  let received = 0;
  let invoiced = 0;
  let po = 0;
  const receivedRows: { date: string; amount: number; payee: string }[] = [];

  for (const t of rows) {
    const kind = incomeKindOf(t);
    if (!kind) continue;
    if (kind === "Amount received") {
      received += t.amount;
      receivedRows.push({
        date: t.transactionDate,
        amount: t.amount,
        payee: t.payeeOrCustomer || t.description || t.category,
      });
    } else if (kind === "Invoice raised") {
      invoiced += t.amount;
    } else {
      po += t.amount;
    }
  }

  return { received, invoiced, po, receivedRows };
}

/** Append the bucket tag to a user's remarks string. */
export function withIncomeKind(remarks: string, kind: IncomeKind): string {
  const base = remarks.replace(TAG, "").trim();
  return `${base}${base ? " " : ""}kind:${kind}`.trim();
}
