/**
 * Receipt text -> transaction fields.
 *
 * Pure functions only (no DOM, no network) so the same parser can be unit
 * tested in Node and used in the browser after OCR.
 *
 * Designed for Indian payment receipts (bank transfer / UPI screenshots,
 * invoices, bills): looks for an amount, a date, a payee, a payment mode and
 * a short description/remarks line.
 */

export interface ParsedReceipt {
  amount: number | null;
  date: string | null; // YYYY-MM-DD
  payee: string;
  description: string;
  remarks: string;
  paymentMode: string;
  reference: string;
  /** Which fields were confidently found in the text. */
  found: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function validYmd(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** Find a date in the text. Handles 19 Dec 2026, 19/12/2026, 2026-12-19. */
export function findDate(text: string): string | null {
  const t = text.replace(/\s+/g, " ");

  // 19 Dec 2026 / 19-Dec-2026 / 19 December 2026
  const named = t.match(
    /\b(\d{1,2})[\s\-./]*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s\-.,/]*(\d{2,4})\b/i,
  );
  if (named) {
    const d = Number(named[1]);
    const m = MONTHS[named[2].toLowerCase().slice(0, 4)] ?? MONTHS[named[2].toLowerCase().slice(0, 3)];
    let y = Number(named[3]);
    if (y < 100) y += 2000;
    const out = validYmd(y, m, d);
    if (out) return out;
  }

  // 2026-12-19
  const iso = t.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) {
    const out = validYmd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (out) return out;
  }

  // 19/12/2026 or 19-12-2026 (day first, Indian format)
  const dmy = t.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (dmy) {
    const out = validYmd(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
    if (out) return out;
  }

  return null;
}

function toNumber(raw: string): number | null {
  const cleaned = raw.replace(/[₹$€£,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Every plausible money figure on a line, in order.
 *
 * OCR often turns ₹ into 7 or 1, so "₹ 1,800" can arrive as "7 1,800". A
 * grouped number (1,800) is taken whole; a lone digit sitting right before a
 * grouped number is treated as the misread currency symbol and skipped.
 */
function moneyTokens(line: string): number[] {
  const out: number[] = [];
  const re = /(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const raw = m[1];
    const grouped = raw.includes(",");
    // Skip a single digit immediately followed by a grouped number ("7 1,800").
    if (!grouped && raw.length === 1) {
      const rest = line.slice(m.index + raw.length);
      if (/^\s+\d{1,3},\d{2,3}/.test(rest)) continue;
    }
    const n = toNumber(raw);
    if (n !== null) out.push(n);
  }
  return out;
}

/** Find the transaction amount. Prefers a labelled amount line, then ₹ figures. */
export function findAmount(text: string): number | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const labelRe =
    /^(?:amount|amt|total|grand\s*total|net\s*amount|bill\s*amount|paid|payment|value|sum)\b/i;

  // 1. A line that starts with an amount label: take the largest figure on it.
  for (const line of lines) {
    if (!labelRe.test(line)) continue;
    const nums = moneyTokens(line).filter((n) => n >= 10 && n <= 100_000_000);
    if (nums.length) return Math.max(...nums);
  }

  // 2. Any line with a currency marker (₹ / Rs / INR).
  for (const line of lines) {
    if (!/(?:₹|rs\.?|inr)/i.test(line)) continue;
    const nums = moneyTokens(line).filter((n) => n >= 10 && n <= 100_000_000);
    if (nums.length) return Math.max(...nums);
  }

  // 3. Fallback: the largest plausible money figure in the whole text.
  const all = moneyTokens(text.replace(/\s+/g, " ")).filter(
    (n) => n >= 10 && n <= 100_000_000,
  );
  if (all.length) return Math.max(...all);

  return null;
}

/** Payment mode from the receipt wording. */
export function findPaymentMode(text: string): string {
  const t = text.toLowerCase();
  if (/\bimps\b/.test(t)) return "Bank Transfer";
  if (/\bneft\b|\brtgs\b|\bbank\s*transfer\b|\btransfer(?:red)?\s*(?:to|from)\b/.test(t)) return "Bank Transfer";
  if (/\bupi\b|\bgpay\b|\bphonepe\b|\bpaytm\b/.test(t)) return "UPI";
  if (/\bcheque\b|\bcheck\b/.test(t)) return "Cheque";
  if (/\bcard\b|\bdebit\b|\bcredit\b/.test(t)) return "Card";
  if (/\bcash\b/.test(t)) return "Cash";
  return "Bank Transfer";
}

/** A human label such as "Transfer to" / "Paid to" / "Vendor". */
export function findPayee(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const patterns: RegExp[] = [
    /^(?:transfer(?:red)?\s*to|paid\s*to|payee|vendor|beneficiary|to)\s*[:\-]\s*(.+)$/i,
    /^(?:received\s*from|from|payer|customer)\s*[:\-]\s*(.+)$/i,
    // "Paid by UPI to Sri Balaji Traders" / "Paid via IMPS to X"
    /^paid\s+(?:by|via|through)\s+\w+\s+to\s+(.+)$/i,
    // "Transfer to 110090340033-mariraj" (no colon)
    /^transfer(?:red)?\s*to\s+(\S.*)$/i,
  ];
  for (const line of lines) {
    for (const re of patterns) {
      const m = line.match(re);
      if (m) {
        let v = m[1].replace(/^[:\-\s]+/, "").trim();
        // "110090340033-mariraj" -> "mariraj": drop a leading account number.
        v = v.replace(/^\d{6,}[\s\-:]+/, "").trim();
        if (v && v.length > 1) return v.slice(0, 120);
      }
    }
  }
  return "";
}

/** Reference / transaction number if present. */
export function findReference(text: string): string {
  const t = text.replace(/\s+/g, " ");
  const m = t.match(
    /(?:transaction\s*reference(?:\s*number)?|reference\s*(?:no\.?|number)?|txn\s*(?:id|no\.?)|utr|rrn(?:\s*number)?|ref\s*no\.?)\s*[:\-]?\s*([A-Z0-9]{6,24})/i,
  );
  return m ? m[1] : "";
}

/** Short description / remarks line. */
export function findRemarks(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(?:remarks?|narration|description|purpose|note|particulars)\s*[:\-]\s*(.+)$/i);
    if (m) {
      const v = m[1].trim();
      if (v) return v.slice(0, 300);
    }
  }
  return "";
}

/** Main entry: parse OCR / document text into transaction fields. */
export function parseReceiptText(text: string): ParsedReceipt {
  const clean = text.replace(/\u00a0/g, " ");
  const amount = findAmount(clean);
  const date = findDate(clean);
  const payee = findPayee(clean);
  const remarks = findRemarks(clean);
  const reference = findReference(clean);
  const paymentMode = findPaymentMode(clean);

  const found: string[] = [];
  if (amount !== null) found.push("amount");
  if (date) found.push("date");
  if (payee) found.push("payee");
  if (remarks) found.push("remarks");
  if (reference) found.push("reference");

  return {
    amount,
    date,
    payee,
    description: remarks || (payee ? `Payment to ${payee}` : ""),
    remarks: remarks || (reference ? `Ref ${reference}` : ""),
    paymentMode,
    reference,
    found,
  };
}
