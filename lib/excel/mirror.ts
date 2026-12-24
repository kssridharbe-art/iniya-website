import {
  appendTableRow,
  deleteTableRow,
  ensureTable,
  readTableRows,
  serializeWrite,
  updateTableRow,
} from "@/lib/excel/workbook";
import { FINANCE_HEADER } from "@/lib/finance-sheet";
import { DOCUMENTS_HEADER, type StoredDocument } from "@/lib/documents-sheet";
import type { ProjectFinance } from "@/lib/project-finance";
import type { AppUser, Project, Split, Transaction } from "@/types";

/**
 * Excel backup mirror.
 *
 * The Google Sheet is the master record the app reads and writes. This module
 * keeps the OneDrive Excel workbook (Anitha_Company_Master_Workbook.xlsx) in
 * step with it, so every income / expense entry, PO, invoice, receipt, project,
 * document and split also lands in Excel.
 *
 * Rules:
 * - Best effort: a mirror failure never fails the user's write. The Google
 *   Sheet write has already succeeded, and the failure is logged.
 * - Only active when the OneDrive workbook env vars are configured. When they
 *   are not, every mirror call is a no-op.
 * - Writes go through the same serializeWrite chain as the rest of the Excel
 *   layer, so concurrent appends cannot collide.
 */

export function mirrorEnabled(): boolean {
  return Boolean(
    process.env.MICROSOFT_TENANT_ID &&
      process.env.MICROSOFT_CLIENT_ID &&
      process.env.MICROSOFT_CLIENT_SECRET &&
      process.env.ONEDRIVE_DRIVE_ID &&
      process.env.ONEDRIVE_WORKBOOK_ITEM_ID,
  );
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

async function run(label: string, task: () => Promise<void>): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    await task();
  } catch (e) {
    console.error(`Excel mirror failed (${label})`, e);
  }
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export function transactionToExcelRow(t: Transaction): unknown[] {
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

export async function mirrorTransaction(t: Transaction): Promise<void> {
  await run("transaction", async () => {
    await serializeWrite(async () => {
      await ensureTable("tblTransactions", "Transactions", [
        "Transaction ID", "Transaction Date", "Project ID", "Project Name",
        "Transaction Type", "Category", "Payee / Customer", "Description",
        "Amount (INR)", "Payment Mode", "Payment Status", "Entered By",
        "Bill / Proof Link", "Remarks", "Source Sheet", "Source Cell",
        "Review Status",
      ]);
      const rows = await readTableRows("tblTransactions");
      // Idempotent: never append the same transaction twice.
      if (rows.some((r) => str(r.values[0]) === t.transactionId)) return;
      await appendTableRow("tblTransactions", transactionToExcelRow(t));
    });
  });
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export function projectToExcelRow(p: Project): unknown[] {
  return [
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
  ];
}

export async function mirrorProject(p: Project): Promise<void> {
  await run("project", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblProjects");
      if (rows.some((r) => str(r.values[0]) === p.projectId)) return;
      await appendTableRow("tblProjects", projectToExcelRow(p));
    });
  });
}

export async function mirrorProjectUpdate(
  projectId: string,
  patch: Partial<Project>,
): Promise<void> {
  await run("project update", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblProjects");
      const hit = rows.find((r) => str(r.values[0]) === projectId);
      if (!hit) return;
      const v = hit.values;
      const merged = [
        str(v[0]),
        str(v[1]),
        patch.client ?? str(v[2]),
        str(v[3]),
        patch.contractValue ?? (num(v[4]) ?? ""),
        patch.approvedBudget ?? (num(v[5]) ?? ""),
        patch.startDate ?? str(v[6]),
        patch.targetCompletion ?? str(v[7]),
        patch.projectStatus ?? str(v[8]),
        patch.notes ?? str(v[9]),
      ];
      await updateTableRow("tblProjects", hit.index, merged);
    });
  });
}

/**
 * Remove a project and its rows from the Excel backup: tblProjects,
 * tblTransactions, tblFinance and tblDocuments.
 */
export async function mirrorProjectDelete(projectId: string): Promise<void> {
  await run("project delete", async () => {
    await serializeWrite(async () => {
      const tables: { name: string; col: number }[] = [
        { name: "tblProjects", col: 0 },
        { name: "tblTransactions", col: 2 },
        { name: "tblFinance", col: 0 },
        { name: "tblDocuments", col: 0 },
      ];
      for (const t of tables) {
        let rows;
        try {
          rows = await readTableRows(t.name);
        } catch {
          continue; // table not present in this workbook
        }
        // Bottom-up so earlier indexes stay valid.
        for (let i = rows.length - 1; i >= 0; i--) {
          if (str(rows[i].values[t.col]) === projectId) {
            await deleteTableRow(t.name, rows[i].index);
          }
        }
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Finance (PO / PO lines / Invoices / Receipts)
// ---------------------------------------------------------------------------

/** Flatten one project's finance into tblFinance rows (same layout as the sheet). */
export function financeToExcelRows(
  finance: ProjectFinance,
  enteredBy: string,
  enteredAt: string,
): unknown[][] {
  const rows: unknown[][] = [];

  if (finance.po) {
    rows.push([
      finance.projectId,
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

/**
 * Replace one project's rows in tblFinance. Other projects' rows are left
 * untouched, mirroring saveProjectFinance on the Google Sheet.
 */
export async function mirrorFinance(
  finance: ProjectFinance,
  enteredBy: string,
): Promise<void> {
  await run("finance", async () => {
    await serializeWrite(async () => {
      await ensureTable("tblFinance", "Finance", FINANCE_HEADER);
      const all = await readTableRows("tblFinance");
      const kept = all.filter((r) => str(r.values[0]) !== finance.projectId);
      const mine = financeToExcelRows(
        finance,
        enteredBy,
        new Date().toISOString(),
      );

      // Update rows in place where possible, then append or delete the tail.
      let cursor = 0;
      for (const row of kept) {
        await updateTableRow("tblFinance", cursor, row.values);
        cursor++;
      }
      for (const row of mine) {
        await appendTableRow("tblFinance", row);
      }
      // Delete any leftover rows past the new end.
      const total = kept.length + mine.length;
      for (let i = all.length - 1; i >= total; i--) {
        await deleteTableRow("tblFinance", i);
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export function documentToExcelRow(d: StoredDocument): unknown[] {
  return [
    d.projectId,
    d.id,
    d.kind,
    d.number,
    d.label,
    d.date,
    d.basic ?? "",
    d.gst ?? "",
    d.total ?? "",
    d.fileName,
    d.mime,
    d.size,
    d.uploadedBy,
    d.uploadedAt,
    d.source,
    d.replaces,
    d.driveFileId,
    d.driveLink,
  ];
}

export async function mirrorDocument(doc: StoredDocument): Promise<void> {
  await run("document", async () => {
    await serializeWrite(async () => {
      await ensureTable("tblDocuments", "Documents", DOCUMENTS_HEADER);
      const rows = await readTableRows("tblDocuments");
      const hit = rows.find((r) => str(r.values[1]) === doc.id);
      if (hit) {
        await updateTableRow("tblDocuments", hit.index, documentToExcelRow(doc));
      } else {
        await appendTableRow("tblDocuments", documentToExcelRow(doc));
      }
    });
  });
}

export async function mirrorDocumentDelete(id: string): Promise<void> {
  await run("document delete", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblDocuments");
      const hit = rows.find((r) => str(r.values[1]) === id);
      if (hit) await deleteTableRow("tblDocuments", hit.index);
    });
  });
}

// ---------------------------------------------------------------------------
// Splits
// ---------------------------------------------------------------------------

export function splitToExcelRow(s: Split): unknown[] {
  return [
    s.splitId,
    s.transactionId,
    s.payee,
    s.amount,
    s.reason,
    s.enteredBy,
    s.enteredAt,
    s.remarks,
  ];
}

export async function mirrorSplit(s: Split): Promise<void> {
  await run("split", async () => {
    await serializeWrite(async () => {
      await ensureTable("tblSplits", "Splits", [
        "Split ID", "Transaction ID", "Payee", "Amount (INR)", "Reason",
        "Entered By", "Entered At", "Remarks",
      ]);
      const rows = await readTableRows("tblSplits");
      if (rows.some((r) => str(r.values[0]) === s.splitId)) return;
      await appendTableRow("tblSplits", splitToExcelRow(s));
    });
  });
}

export async function mirrorSplitRemarks(
  splitId: string,
  remarks: string,
): Promise<void> {
  await run("split remarks", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblSplits");
      const hit = rows.find((r) => str(r.values[0]) === splitId);
      if (!hit) return;
      const v = hit.values;
      await updateTableRow("tblSplits", hit.index, [
        str(v[0]),
        str(v[1]),
        str(v[2]),
        num(v[3]) ?? 0,
        str(v[4]),
        str(v[5]),
        str(v[6]),
        remarks,
      ]);
    });
  });
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function mirrorUserPassword(
  email: string,
  passwordHash: string,
): Promise<void> {
  await run("user password", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblUsers");
      const hit = rows.find(
        (r) => str(r.values[2]).toLowerCase() === email.toLowerCase(),
      );
      if (!hit) return;
      const v = hit.values;
      await updateTableRow("tblUsers", hit.index, [
        str(v[0]),
        str(v[1]),
        str(v[2]),
        str(v[3]),
        str(v[4]),
        str(v[5]),
        passwordHash,
      ]);
    });
  });
}

export async function mirrorUserRole(
  email: string,
  role: AppUser["role"],
): Promise<void> {
  await run("user role", async () => {
    await serializeWrite(async () => {
      const rows = await readTableRows("tblUsers");
      const hit = rows.find(
        (r) => str(r.values[2]).toLowerCase() === email.toLowerCase(),
      );
      if (!hit) return;
      const v = hit.values;
      await updateTableRow("tblUsers", hit.index, [
        str(v[0]),
        str(v[1]),
        str(v[2]),
        role,
        str(v[4]),
        str(v[5]),
        str(v[6]),
      ]);
    });
  });
}

export { FINANCE_HEADER, DOCUMENTS_HEADER };
