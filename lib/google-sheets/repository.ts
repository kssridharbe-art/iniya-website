import {
  appendValues,
  deleteSheetRows,
  ensureSheet,
  getValues,
  updateValues,
} from "@/lib/google-sheets/client";
import {
  FINANCE_HEADER,
  FINANCE_RANGE,
  financeToRows,
  rowsToFinance,
} from "@/lib/finance-sheet";
import {
  DOCUMENTS_COLUMNS,
  DOCUMENTS_HEADER,
  DOCUMENTS_RANGE,
  documentToRow,
  rowToDocument,
  type StoredDocument,
} from "@/lib/documents-sheet";
import type { ProjectFinance } from "@/lib/project-finance";
import type {
  AppUser,
  Category,
  Project,
  Role,
  Split,
  Transaction,
  TransactionType,
} from "@/types";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function sheetDate(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    // Sheets serial date: days since 1899-12-30.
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

// Rows come back without the header row because we read from row 2 down.
export async function getProjects(): Promise<Project[]> {
  const rows = await getValues("Projects!A2:J");
  return rows
    .map((v) => ({
      projectId: str(v[0]),
      projectName: str(v[1]),
      client: str(v[2]),
      location: str(v[3]),
      contractValue: num(v[4]),
      approvedBudget: num(v[5]),
      startDate: sheetDate(v[6]),
      targetCompletion: sheetDate(v[7]),
      projectStatus: str(v[8]),
      notes: str(v[9]),
    }))
    .filter((p) => p.projectId);
}

export async function getTransactions(): Promise<Transaction[]> {
  const rows = await getValues("Transactions!A2:Q");
  return rows
    .map((v) => ({
      transactionId: str(v[0]),
      transactionDate: sheetDate(v[1]),
      projectId: str(v[2]),
      projectName: str(v[3]),
      transactionType: (str(v[4]) === "Income" ? "Income" : "Expense") as TransactionType,
      category: str(v[5]),
      payeeOrCustomer: str(v[6]),
      description: str(v[7]),
      amount: num(v[8]) ?? 0,
      paymentMode: str(v[9]),
      paymentStatus: str(v[10]),
      enteredBy: str(v[11]),
      billProofLink: str(v[12]),
      remarks: str(v[13]),
      sourceSheet: str(v[14]),
      sourceCell: str(v[15]),
      reviewStatus: str(v[16]),
    }))
    .filter((t) => t.transactionId);
}

export async function getCategories(): Promise<Category[]> {
  const rows = await getValues("Categories!A2:D");
  return rows
    .map((v) => ({
      categoryId: str(v[0]),
      transactionType: (str(v[1]) === "Income" ? "Income" : "Expense") as TransactionType,
      categoryName: str(v[2]),
      active: str(v[3]).toLowerCase() !== "no",
    }))
    .filter((c) => c.categoryName);
}

export async function getUsers(): Promise<AppUser[]> {
  const rows = await getValues("Users!A2:G");
  return rows
    .map((v) => ({
      userId: str(v[0]),
      fullName: str(v[1]),
      email: str(v[2]).toLowerCase(),
      role: (str(v[3]) || "Site Engineer") as Role,
      assignedProjectIds: str(v[4])
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      active: str(v[5]).toLowerCase() !== "no",
      passwordHash: str(v[6]),
    }))
    .filter((u) => u.email);
}

export async function setUserPassword(
  email: string,
  passwordHash: string,
): Promise<boolean> {
  return serializeWrite(async () => {
    const rows = await getValues("Users!A2:G");
    const idx = rows.findIndex(
      (r) => str(r[2]).toLowerCase() === email.toLowerCase(),
    );
    if (idx === -1) return false;
    // Make sure the Password Hash header exists in G1.
    const header = await getValues("Users!G1");
    if (!header.length || !str(header[0]?.[0])) {
      await updateValues("Users!G1", [["Password Hash"]]);
    }
    // +2: header row plus 1-based row numbering.
    await updateValues(`Users!G${idx + 2}`, [[passwordHash]]);
    return true;
  });
}

export async function setUserRole(
  email: string,
  role: Role,
): Promise<boolean> {
  return serializeWrite(async () => {
    const rows = await getValues("Users!A2:G");
    const idx = rows.findIndex(
      (r) => str(r[2]).toLowerCase() === email.toLowerCase(),
    );
    if (idx === -1) return false;
    // +2: header row plus 1-based row numbering.
    await updateValues(`Users!D${idx + 2}`, [[role]]);
    return true;
  });
}

export function transactionToRow(t: Transaction): unknown[] {
  return [
    t.transactionId,
    t.transactionDate,
    t.projectId,
    t.projectName,
    t.transactionType,
    t.category,
    t.payeeOrCustomer,
    t.description,
    t.amount,
    t.paymentMode,
    t.paymentStatus,
    t.enteredBy,
    t.billProofLink,
    t.remarks,
    t.sourceSheet,
    t.sourceCell,
    t.reviewStatus,
  ];
}

let writeChain: Promise<unknown> = Promise.resolve();

export function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeChain.then(task, task);
  writeChain = run.catch(() => undefined);
  return run;
}

export async function appendTransaction(t: Transaction): Promise<void> {
  await serializeWrite(async () => {
    await appendValues("Transactions!A:Q", [transactionToRow(t)]);
  });
  // Also write the entry into its site ledger tab (date row, category column
  // for an expense; the income column for money received) so the site sheet
  // and its SUM totals stay in step. Best effort.
  try {
    const { syncExpenseToSiteTab, syncIncomeToSiteTab } = await import("@/lib/site-tabs");
    if (t.transactionType === "Income") {
      await syncIncomeToSiteTab(t);
    } else {
      await syncExpenseToSiteTab(t);
    }
  } catch (e) {
    console.error("Site tab sync failed", e);
  }
}

export async function getSplits(): Promise<Split[]> {
  let rows: unknown[][];
  try {
    rows = await getValues("Splits!A2:H");
  } catch {
    // Tab does not exist yet: no splits have been recorded.
    return [];
  }
  return rows
    .map((v) => ({
      splitId: str(v[0]),
      transactionId: str(v[1]),
      payee: str(v[2]),
      amount: num(v[3]) ?? 0,
      reason: str(v[4]),
      enteredBy: str(v[5]),
      enteredAt: str(v[6]),
      remarks: str(v[7]),
    }))
    .filter((s) => s.splitId && s.transactionId);
}

export async function appendSplit(s: Split): Promise<void> {
  await serializeWrite(async () => {
    await ensureSheet("Splits");
    const header = await getValues("Splits!A1:H1");
    if (!header.length || !str(header[0]?.[0])) {
      await updateValues("Splits!A1:H1", [
        [
          "Split ID",
          "Transaction ID",
          "Payee",
          "Amount (INR)",
          "Reason",
          "Entered By",
          "Entered At",
          "Remarks",
        ],
      ]);
    }
    await appendValues("Splits!A:H", [
      [
        s.splitId,
        s.transactionId,
        s.payee,
        s.amount,
        s.reason,
        s.enteredBy,
        s.enteredAt,
        s.remarks,
      ],
    ]);
  });
}

export async function updateSplitRemarks(
  splitId: string,
  remarks: string,
): Promise<boolean> {
  return serializeWrite(async () => {
    const rows = await getValues("Splits!A2:H");
    const idx = rows.findIndex((r) => str(r[0]) === splitId);
    if (idx === -1) return false;
    // +2: header row plus 1-based row numbering.
    await updateValues(`Splits!H${idx + 2}`, [[remarks]]);
    return true;
  });
}

export async function appendProject(p: Project): Promise<void> {
  await serializeWrite(async () => {
    await appendValues("Projects!A:J", [
      [
        p.projectId,
        p.projectName,
        p.client,
        p.location,
        p.contractValue ?? "",
        p.approvedBudget ?? "",
        p.startDate,
        p.targetCompletion,
        p.projectStatus,
        p.notes,
      ],
    ]);
  });
}

export async function updateProjectRow(
  projectId: string,
  patch: Partial<Project>,
): Promise<void> {
  await serializeWrite(async () => {
    const rows = await getValues("Projects!A2:J");
    const idx = rows.findIndex((r) => str(r[0]) === projectId);
    if (idx === -1) throw new Error(`Project ${projectId} not found`);

    const v = rows[idx] as unknown[];
    const merged = [
      str(v[0]),
      str(v[1]),
      patch.client ?? str(v[2]),
      str(v[3]),
      patch.contractValue ?? (num(v[4]) ?? ""),
      patch.approvedBudget ?? (num(v[5]) ?? ""),
      patch.startDate ?? sheetDate(v[6]),
      patch.targetCompletion ?? sheetDate(v[7]),
      patch.projectStatus ?? str(v[8]),
      patch.notes ?? str(v[9]),
    ];
    // +2: header row plus 1-based row numbering.
    await updateValues(`Projects!A${idx + 2}:J${idx + 2}`, [merged]);
  });
}

/**
 * Delete one project and everything that belongs to it: its Projects row, its
 * transactions, and its Finance / Documents rows when those tabs exist.
 * Returns how many rows were removed from each tab.
 */
export async function deleteProject(
  projectId: string,
): Promise<{ project: number; transactions: number; finance: number; documents: number }> {
  return serializeWrite(async () => {
    const removed = { project: 0, transactions: 0, finance: 0, documents: 0 };

    // Projects: the row whose Project ID matches.
    const projects = await getValues("Projects!A2:J");
    const projRows = projects
      .map((r, i) => (str(r[0]) === projectId ? i + 2 : -1))
      .filter((n) => n > 0);
    removed.project = await deleteSheetRows("Projects", projRows);

    // Transactions: every row whose Project ID (column C) matches.
    const tx = await getValues("Transactions!A2:Q");
    const txRows = tx
      .map((r, i) => (str(r[2]) === projectId ? i + 2 : -1))
      .filter((n) => n > 0);
    removed.transactions = await deleteSheetRows("Transactions", txRows);

    // Finance: column A is Project ID. Tab may not exist yet.
    try {
      const fin = await getValues("Finance!A2:M");
      const finRows = fin
        .map((r, i) => (str(r[0]) === projectId ? i + 2 : -1))
        .filter((n) => n > 0);
      removed.finance = await deleteSheetRows("Finance", finRows);
    } catch {
      removed.finance = 0;
    }

    // Documents: column A is Project ID. Collect the Drive file ids first so
    // the uploaded files are removed too, not left orphaned in Drive.
    let driveFileIds: string[] = [];
    try {
      const docs = await getValues("Documents!A2:R");
      const docRows = docs
        .map((r, i) => (str(r[0]) === projectId ? i + 2 : -1))
        .filter((n) => n > 0);
      driveFileIds = docs
        .filter((r) => str(r[0]) === projectId)
        .map((r) => str(r[16]))
        .filter(Boolean);
      removed.documents = await deleteSheetRows("Documents", docRows);
    } catch {
      removed.documents = 0;
    }

    // Delete the Drive files after the rows are gone. Best effort: a Drive
    // failure must not undo the sheet cleanup.
    if (driveFileIds.length > 0) {
      try {
        const { deleteFile } = await import("@/lib/google-drive/client");
        for (const fileId of driveFileIds) {
          await deleteFile(fileId).catch(() => undefined);
        }
      } catch (e) {
        console.error("Project delete: Drive file cleanup failed", e);
      }
    }

    return removed;
  });
}

/**
 * Read one project's finance rows from the Finance tab. Returns null when the
 * project has no rows yet (the caller falls back to seed data).
 */
export async function getProjectFinance(
  projectId: string,
): Promise<ProjectFinance | null> {
  let rows: unknown[][];
  try {
    rows = await getValues(FINANCE_RANGE);
  } catch {
    // Tab does not exist yet.
    return null;
  }
  const mine = rows.filter((r) => str(r[0]) === projectId);
  if (mine.length === 0) return null;
  return rowsToFinance(projectId, mine);
}

/**
 * Receipt totals per project from the Finance tab, in one read.
 * Used by summarize() so every screen shows the same Amount received.
 */
export async function getFinanceReceiptsByProject(): Promise<Record<string, number>> {
  let rows: unknown[][];
  try {
    rows = await getValues(FINANCE_RANGE);
  } catch {
    return {};
  }
  const out: Record<string, number> = {};
  for (const v of rows) {
    if (str(v[1]) !== "Receipt") continue;
    const id = str(v[0]);
    if (!id) continue;
    out[id] = (out[id] ?? 0) + (num(v[10]) ?? 0);
  }
  return out;
}

/**
 * PO basic (without GST) per project from the Finance tab, in one read.
 * Used by the dashboard bars so they measure against the tax-free PO.
 */
export async function getFinancePoByProject(): Promise<Record<string, number>> {
  let rows: unknown[][];
  try {
    rows = await getValues(FINANCE_RANGE);
  } catch {
    return {};
  }
  const out: Record<string, number> = {};
  for (const v of rows) {
    if (str(v[1]) !== "PO") continue;
    const id = str(v[0]);
    if (!id) continue;
    out[id] = (out[id] ?? 0) + (num(v[7]) ?? 0);
  }
  return out;
}

/**
 * Replace one project's rows in the Finance tab. Other projects' rows are
 * left untouched.
 */
export async function saveProjectFinance(
  finance: ProjectFinance,
  enteredBy: string,
): Promise<void> {
  await serializeWrite(async () => {
    await ensureSheet("Finance");
    const header = await getValues("Finance!A1:M1");
    if (!header.length || !str(header[0]?.[0])) {
      await updateValues("Finance!A1:M1", [FINANCE_HEADER]);
    }

    const all = await getValues(FINANCE_RANGE);
    const kept = all.filter((r) => str(r[0]) !== finance.projectId);
    const mine = financeToRows(finance, enteredBy, new Date().toISOString());

    // Rewrite the whole data range: kept rows for other projects first, then
    // this project's fresh rows. Clear any leftover tail rows.
    const combined = [...kept, ...mine];
    if (combined.length > 0) {
      await updateValues(`Finance!A2:M${combined.length + 1}`, combined);
    }
    if (all.length > combined.length) {
      const blanks = Array.from(
        { length: all.length - combined.length },
        () => Array(13).fill(""),
      );
      await updateValues(
        `Finance!A${combined.length + 2}:M${all.length + 1}`,
        blanks,
      );
    }
  });
}

// ---------------------------------------------------------------------------
// Documents (uploaded PO / invoice files and edits to shipped documents)
// File bytes live in Google Drive; the sheet holds the metadata and the link.
// ---------------------------------------------------------------------------

async function ensureTab(title: string, header: unknown[]): Promise<void> {
  await ensureSheet(title);
  const lastCol = String.fromCharCode(64 + header.length);
  const existing = await getValues(`${title}!A1:${lastCol}1`);
  if (!existing.length || !str(existing[0]?.[0])) {
    await updateValues(`${title}!A1:${lastCol}1`, [header]);
  }
}

/** One project's stored documents (uploads and edits), newest first. */
export async function getProjectDocuments(
  projectId: string,
): Promise<StoredDocument[]> {
  let rows: unknown[][];
  try {
    rows = await getValues(DOCUMENTS_RANGE);
  } catch {
    return [];
  }
  return rows
    .map(rowToDocument)
    .filter((d): d is StoredDocument => d !== null && d.projectId === projectId)
    .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
}

// ---------------------------------------------------------------------------
// Document Files fallback tab
//
// When Google Drive is not available (Drive API disabled, or no
// GOOGLE_DRIVE_FOLDER_ID set) the uploaded bytes are kept in the workbook
// itself: one row per document, base64 split across columns E onward so no
// cell goes over the 50,000-character limit.
//   A Doc ID | B File Name | C Mime | D Size | E.. base64 chunks
// ---------------------------------------------------------------------------
const FILES_TAB = "Document Files";
const FILES_HEADER = ["Doc ID", "File Name", "Mime", "Size", "Data"];
const BASE64_CHUNK = 45000;

function chunkBase64(b64: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < b64.length; i += BASE64_CHUNK) {
    out.push(b64.slice(i, i + BASE64_CHUNK));
  }
  return out.length ? out : [""];
}

function colLetterAt(index: number): string {
  let n = index;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

async function saveFileToSheet(
  docId: string,
  bytes: Buffer,
  fileName: string,
  mime: string,
): Promise<void> {
  await ensureTab(FILES_TAB, FILES_HEADER);
  const existing = await getValues(`${FILES_TAB}!A2:ZZ`);
  const kept = existing.filter((r) => str(r[0]) !== docId);
  const chunks = chunkBase64(bytes.toString("base64"));
  const row = [docId, fileName, mime, bytes.length, ...chunks];
  const combined = [...kept, row];
  const lastCol = colLetterAt(Math.max(4, 4 + chunks.length - 1));
  // RAW: base64 chunks can start with "+" or "-", which USER_ENTERED would
  // parse as a formula and corrupt the stored file.
  await updateValues(`${FILES_TAB}!A2:${lastCol}${combined.length + 1}`, combined, "RAW");
  if (existing.length > combined.length) {
    const blanks = Array.from({ length: existing.length - combined.length }, () =>
      Array(5 + chunks.length).fill(""),
    );
    await updateValues(
      `${FILES_TAB}!A${combined.length + 2}:${lastCol}${existing.length + 1}`,
      blanks,
      "RAW",
    );
  }
}

async function readFileFromSheet(
  docId: string,
): Promise<{ bytes: Buffer; mime: string; fileName: string } | null> {
  let rows: unknown[][];
  try {
    rows = await getValues(`${FILES_TAB}!A2:ZZ`);
  } catch {
    return null;
  }
  const row = rows.find((r) => str(r[0]) === docId);
  if (!row) return null;
  const b64 = row.slice(4).map((c) => str(c)).join("");
  if (!b64) return null;
  return {
    bytes: Buffer.from(b64, "base64"),
    mime: str(row[2]) || "application/octet-stream",
    fileName: str(row[1]) || docId,
  };
}

async function deleteFileFromSheet(docId: string): Promise<void> {
  try {
    const rows = await getValues(`${FILES_TAB}!A2:ZZ`);
    const kept = rows.filter((r) => str(r[0]) !== docId);
    if (kept.length === rows.length) return;
    if (kept.length > 0) {
      await updateValues(`${FILES_TAB}!A2:ZZ${kept.length + 1}`, kept, "RAW");
    }
    const blanks = Array.from({ length: rows.length - kept.length }, () =>
      Array(20).fill(""),
    );
    await updateValues(
      `${FILES_TAB}!A${kept.length + 2}:ZZ${rows.length + 1}`,
      blanks,
      "RAW",
    );
  } catch {
    // Tab missing: nothing to clean up.
  }
}

/**
 * Insert or replace one document row. When bytes are given they are uploaded
 * to Drive first and the returned file id / link are stored on the row. If
 * Drive is unavailable the bytes are kept in the Document Files tab instead.
 */
export async function saveDocument(
  doc: StoredDocument,
  bytes?: Buffer,
): Promise<StoredDocument> {
  let saved = doc;
  let replacedDriveId = "";
  if (bytes) {
    // Uploaded files are stored in the workbook's Document Files tab. Google
    // Drive is not used: a service account has no Drive storage quota, so it
    // cannot create files in a My Drive folder even as an Editor.
    await saveFileToSheet(doc.id, bytes, doc.fileName, doc.mime);
    saved = { ...doc, driveFileId: "", driveLink: "" };
    // Remember the previous file so it can be removed once the row is updated.
    try {
      const rows = await getValues(DOCUMENTS_RANGE);
      const prev = rows.map(rowToDocument).find((d) => d && d.id === doc.id);
      replacedDriveId = prev?.driveFileId ?? "";
    } catch {
      replacedDriveId = "";
    }
  }

  await serializeWrite(async () => {
    await ensureTab("Documents", DOCUMENTS_HEADER);

    const all = await getValues(DOCUMENTS_RANGE);
    if (!bytes) {
      // An edit without a replacement file keeps the existing Drive file.
      const prev = all.map(rowToDocument).find((d) => d && d.id === saved.id);
      if (prev?.driveFileId) {
        saved = {
          ...saved,
          driveFileId: prev.driveFileId,
          driveLink: prev.driveLink,
        };
      }
    }
    const kept = all.filter((r) => str(r[1]) !== saved.id);
    const combined = [...kept, documentToRow(saved)];
    await updateValues(`Documents!A2:R${combined.length + 1}`, combined);
    if (all.length > combined.length) {
      const blanks = Array.from({ length: all.length - combined.length }, () =>
        Array(DOCUMENTS_COLUMNS).fill(""),
      );
      await updateValues(
        `Documents!A${combined.length + 2}:R${all.length + 1}`,
        blanks,
      );
    }
  });

  if (replacedDriveId && replacedDriveId !== saved.driveFileId) {
    const { deleteFile } = await import("@/lib/google-drive/client");
    await deleteFile(replacedDriveId).catch(() => undefined);
  }

  return saved;
}

/** Remove a document row and its Drive file. */
export async function deleteDocument(id: string): Promise<void> {
  let driveFileId = "";
  await serializeWrite(async () => {
    const all = await getValues(DOCUMENTS_RANGE);
    const hit = all.map(rowToDocument).find((d) => d && d.id === id);
    driveFileId = hit?.driveFileId ?? "";
    const kept = all.filter((r) => str(r[1]) !== id);
    if (kept.length > 0) {
      await updateValues(`Documents!A2:R${kept.length + 1}`, kept);
    }
    if (all.length > kept.length) {
      const blanks = Array.from({ length: all.length - kept.length }, () =>
        Array(DOCUMENTS_COLUMNS).fill(""),
      );
      await updateValues(`Documents!A${kept.length + 2}:R${all.length + 1}`, blanks);
    }
  });

  if (driveFileId) {
    const { deleteFile } = await import("@/lib/google-drive/client");
    await deleteFile(driveFileId);
  }
  await deleteFileFromSheet(id);
}

/** Download one document's bytes from Drive, or from the sheet file store. */
export async function getDocumentFile(
  id: string,
): Promise<{ bytes: Buffer; mime: string; fileName: string } | null> {
  const docs = await getValues(DOCUMENTS_RANGE);
  const doc = docs.map(rowToDocument).find((d) => d && d.id === id);
  if (!doc) return null;

  if (doc.driveFileId) {
    const { downloadFile } = await import("@/lib/google-drive/client");
    return downloadFile(doc.driveFileId);
  }
  return readFileFromSheet(id);
}
