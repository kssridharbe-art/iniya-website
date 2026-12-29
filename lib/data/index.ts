import type {
  AppUser,
  Category,
  CompanySummary,
  Project,
  Split,
  Transaction,
} from "@/types";
import { incomeTotals } from "@/lib/income-kind";

/**
 * Data provider switch.
 *
 * - Google Sheets (default when GOOGLE_SHEET_ID + service account are set)
 * - OneDrive Excel via Microsoft Graph (when the Microsoft/OneDrive vars are set)
 *
 * Both expose the same functions so the pages and API routes do not care
 * which workbook backend is live.
 */
export function backend(): "google" | "onedrive" | "demo" | "none" {
  if (process.env.DEMO_MODE === "1") {
    return "demo";
  }
  if (
    process.env.GOOGLE_SHEET_ID &&
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY
  ) {
    return "google";
  }
  if (
    process.env.MICROSOFT_TENANT_ID &&
    process.env.MICROSOFT_CLIENT_ID &&
    process.env.MICROSOFT_CLIENT_SECRET &&
    process.env.ONEDRIVE_DRIVE_ID &&
    process.env.ONEDRIVE_WORKBOOK_ITEM_ID
  ) {
    return "onedrive";
  }
  return "none";
}

export async function getProjects(): Promise<Project[]> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).getProjects();
  }
  if (backend() === "google") {
    return (await import("@/lib/google-sheets/repository")).getProjects();
  }
  return (await import("@/lib/excel/repository")).getProjects();
}

export async function getTransactions(): Promise<Transaction[]> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).getTransactions();
  }
  if (backend() === "google") {
    return (await import("@/lib/google-sheets/repository")).getTransactions();
  }
  return (await import("@/lib/excel/repository")).getTransactions();
}

export async function getCategories(): Promise<Category[]> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).getCategories();
  }
  if (backend() === "google") {
    return (await import("@/lib/google-sheets/repository")).getCategories();
  }
  return (await import("@/lib/excel/repository")).getCategories();
}

export async function getUsers(): Promise<AppUser[]> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).getUsers();
  }
  if (backend() === "google") {
    return (await import("@/lib/google-sheets/repository")).getUsers();
  }
  return (await import("@/lib/excel/repository")).getUsers();
}

export async function setUserPassword(
  email: string,
  passwordHash: string,
): Promise<boolean> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).setUserPassword(email, passwordHash);
  }
  if (backend() === "google") {
    const ok = await (await import("@/lib/google-sheets/repository")).setUserPassword(
      email,
      passwordHash,
    );
    if (ok) {
      const { mirrorUserPassword } = await import("@/lib/excel/mirror");
      await mirrorUserPassword(email, passwordHash);
    }
    return ok;
  }
  return (await import("@/lib/excel/repository")).setUserPassword(
    email,
    passwordHash,
  );
}

export async function setUserRole(
  email: string,
  role: AppUser["role"],
): Promise<boolean> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).setUserRole(email, role);
  }
  if (backend() === "google") {
    const ok = await (await import("@/lib/google-sheets/repository")).setUserRole(
      email,
      role,
    );
    if (ok) {
      const { mirrorUserRole } = await import("@/lib/excel/mirror");
      await mirrorUserRole(email, role);
    }
    return ok;
  }
  const { readTableRows, updateTableRow, serializeWrite } = await import(
    "@/lib/excel/workbook"
  );
  const rows = await readTableRows("tblUsers");
  const hit = rows.find(
    (r) => String(r.values[2]).toLowerCase() === email.toLowerCase(),
  );
  if (!hit) return false;
  const v = hit.values;
  await serializeWrite(async () => {
    await updateTableRow("tblUsers", hit.index, [
      String(v[0] ?? ""),
      String(v[1] ?? ""),
      String(v[2] ?? ""),
      role,
      String(v[4] ?? ""),
      String(v[5] ?? ""),
      String(v[6] ?? ""),
    ]);
  });
  return true;
}

export async function getSplits(): Promise<Split[]> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).getSplits();
  }
  if (backend() === "google") {
    return (await import("@/lib/google-sheets/repository")).getSplits();
  }
  return [];
}

export async function appendSplit(s: Split): Promise<void> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).appendSplit(s);
  }
  if (backend() === "google") {
    await (await import("@/lib/google-sheets/repository")).appendSplit(s);
    const { mirrorSplit } = await import("@/lib/excel/mirror");
    await mirrorSplit(s);
    return;
  }
  throw new Error("Splits are only supported on the Google Sheets backend");
}

export async function updateSplitRemarks(
  splitId: string,
  remarks: string,
): Promise<boolean> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).updateSplitRemarks(splitId, remarks);
  }
  if (backend() === "google") {
    const ok = await (await import("@/lib/google-sheets/repository")).updateSplitRemarks(
      splitId,
      remarks,
    );
    if (ok) {
      const { mirrorSplitRemarks } = await import("@/lib/excel/mirror");
      await mirrorSplitRemarks(splitId, remarks);
    }
    return ok;
  }
  throw new Error("Splits are only supported on the Google Sheets backend");
}

export async function appendTransaction(t: Transaction): Promise<void> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).appendTransaction(t);
  }
  if (backend() === "google") {
    await (await import("@/lib/google-sheets/repository")).appendTransaction(t);
    // Excel backup: every income / expense entry also lands in the workbook.
    const { mirrorTransaction } = await import("@/lib/excel/mirror");
    await mirrorTransaction(t);
    return;
  }
  return (await import("@/lib/excel/repository")).appendTransaction(t);
}

export async function appendProject(p: Project): Promise<void> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).appendProject(p);
  }
  if (backend() === "google") {
    await (await import("@/lib/google-sheets/repository")).appendProject(p);
    const { mirrorProject } = await import("@/lib/excel/mirror");
    await mirrorProject(p);
    return;
  }
  const { appendTableRow, serializeWrite } = await import("@/lib/excel/workbook");
  await serializeWrite(async () => {
    await appendTableRow("tblProjects", [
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
    ]);
  });
}

export async function updateProject(
  projectId: string,
  patch: Partial<Project>,
): Promise<void> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).updateProjectRow(projectId, patch);
  }
  if (backend() === "google") {
    await (await import("@/lib/google-sheets/repository")).updateProjectRow(
      projectId,
      patch,
    );
    const { mirrorProjectUpdate } = await import("@/lib/excel/mirror");
    await mirrorProjectUpdate(projectId, patch);
    return;
  }
  const { readTableRows, updateTableRow, serializeWrite } = await import(
    "@/lib/excel/workbook"
  );
  const rows = await readTableRows("tblProjects");
  const hit = rows.find((r) => String(r.values[0]).trim() === projectId);
  if (!hit) throw new Error(`Project ${projectId} not found`);
  const v = hit.values;
  const merged = [
    String(v[0] ?? ""),
    String(v[1] ?? ""),
    patch.client ?? String(v[2] ?? ""),
    String(v[3] ?? ""),
    patch.contractValue ?? (v[4] ?? ""),
    patch.approvedBudget ?? (v[5] ?? ""),
    patch.startDate ?? String(v[6] ?? ""),
    patch.targetCompletion ?? String(v[7] ?? ""),
    patch.projectStatus ?? String(v[8] ?? ""),
    patch.notes ?? String(v[9] ?? ""),
  ];
  await serializeWrite(async () => {
    await updateTableRow("tblProjects", hit.index, merged);
  });
}

/**
 * Delete a project and everything that belongs to it (its Projects row, its
 * transactions, and its Finance / Documents rows). Returns the row counts
 * removed from each tab.
 */
export async function deleteProject(
  projectId: string,
): Promise<{ project: number; transactions: number; finance: number; documents: number }> {
  if (backend() === "demo") {
    return (await import("@/lib/data/demo")).deleteDemoProject(projectId);
  }
  if (backend() === "google") {
    const { deleteProject: del } = await import("@/lib/google-sheets/repository");
    const removed = await del(projectId);
    const { mirrorProjectDelete } = await import("@/lib/excel/mirror");
    await mirrorProjectDelete(projectId);
    return removed;
  }
  // OneDrive Excel backend: delete the rows from the tables directly.
  const { readTableRows, deleteTableRow, serializeWrite } = await import(
    "@/lib/excel/workbook"
  );
  const removed = { project: 0, transactions: 0, finance: 0, documents: 0 };
  await serializeWrite(async () => {
    const projects = await readTableRows("tblProjects");
    for (let i = projects.length - 1; i >= 0; i--) {
      if (String(projects[i].values[0] ?? "").trim() === projectId) {
        await deleteTableRow("tblProjects", projects[i].index);
        removed.project++;
      }
    }
    const tx = await readTableRows("tblTransactions");
    for (let i = tx.length - 1; i >= 0; i--) {
      if (String(tx[i].values[2] ?? "").trim() === projectId) {
        await deleteTableRow("tblTransactions", tx[i].index);
        removed.transactions++;
      }
    }
  });
  return removed;
}

/**
 * Amount received per project from the Finance tab's Receipt rows.
 *
 * The dashboard's "Amount received" is Finance-tab receipts + Income entries
 * tagged Amount received. Every screen that shows that figure must use the
 * same sum, so summarize() takes this map and adds it to the Income total.
 */
export async function getFinanceReceiptsByProject(): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (backend() === "demo") {
    const { getDemoFinance } = await import("@/lib/data/demo");
    const projects = await getProjects();
    for (const p of projects) {
      const f = await getDemoFinance(p.projectId);
      out[p.projectId] = f.receipts.reduce((s, r) => s + r.amount, 0);
    }
    return out;
  }
  if (backend() === "google") {
    const { getFinanceReceiptsByProject } = await import(
      "@/lib/google-sheets/repository"
    );
    return getFinanceReceiptsByProject();
  }
  return out;
}

/**
 * PO basic (without GST) per project from the Finance tab, in one read.
 * The dashboard "Spend by project" bars and budget-used figure measure against
 * this tax-free figure, the same one the project dashboard uses.
 */
export async function getFinancePoByProject(): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (backend() === "demo") {
    const { getDemoFinance } = await import("@/lib/data/demo");
    const projects = await getProjects();
    for (const p of projects) {
      const f = await getDemoFinance(p.projectId);
      if (f.po?.basic) out[p.projectId] = f.po.basic;
    }
    return out;
  }
  if (backend() === "google") {
    const { getFinancePoByProject } = await import(
      "@/lib/google-sheets/repository"
    );
    return getFinancePoByProject();
  }
  return out;
}

export function summarize(
  projects: Project[],
  transactions: Transaction[],
  financeReceipts: Record<string, number> = {},
  financePo: Record<string, number> = {},
): CompanySummary {
  // Pure function, identical for both backends. Kept here so the pages import
  // one module.
  const summaries = projects.map((project) => {
    const rows = transactions.filter((t) => t.projectId === project.projectId);
    const expenses = rows
      .filter((t) => t.transactionType === "Expense")
      .reduce((s, t) => s + t.amount, 0);
    // Amount received = Finance-tab receipts + Income entries tagged
    // "Amount received" (untagged Income entries count as Amount received).
    // Same sum the project dashboard shows.
    const receipts =
      incomeTotals(rows).received + (financeReceipts[project.projectId] ?? 0);
    const supplierPayments = rows
      .filter((t) => t.transactionType === "Expense" && t.paymentStatus !== "Unpaid")
      .reduce((s, t) => s + t.amount, 0);
    const unpaid = rows
      .filter((t) => t.transactionType === "Expense" && t.paymentStatus === "Unpaid")
      .reduce((s, t) => s + t.amount, 0);

    const byCategoryMap = new Map<string, number>();
    for (const t of rows) {
      if (t.transactionType !== "Expense") continue;
      const key = t.category || "Other";
      byCategoryMap.set(key, (byCategoryMap.get(key) ?? 0) + t.amount);
    }
    const byCategory = [...byCategoryMap.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const dates = rows.map((r) => r.transactionDate).filter(Boolean).sort();
    // PO basic (without GST) = Finance-tab PO basic + Income entries tagged PO,
    // the same figure the project dashboard gauges use.
    const poBasicSum = (financePo[project.projectId] ?? 0) + incomeTotals(rows).po;
    const poBasic = poBasicSum > 0 ? poBasicSum : null;
    const budgetBase = poBasic ?? project.approvedBudget ?? project.contractValue;

    return {
      project,
      poBasic,
      expenses,
      receipts,
      supplierPayments,
      outstanding: unpaid > 0 ? unpaid : null,
      budgetRemaining: budgetBase === null ? null : budgetBase - expenses,
      netCash: receipts - expenses,
      transactionCount: rows.length,
      byCategory,
      lastActivity: dates.length ? dates[dates.length - 1] : null,
    };
  });

  const totalContractValue = projects.reduce((s, p) => s + (p.contractValue ?? 0), 0);
  const totalExpenses = summaries.reduce((s, p) => s + p.expenses, 0);
  const totalReceipts = summaries.reduce((s, p) => s + p.receipts, 0);
  const budgetBase = summaries.reduce(
    (s, x) => s + (x.poBasic ?? x.project.approvedBudget ?? x.project.contractValue ?? 0),
    0,
  );
  const anyBudget = summaries.some(
    (x) => (x.poBasic ?? x.project.approvedBudget ?? x.project.contractValue) !== null,
  );

  return {
    projects: summaries,
    totalContractValue,
    totalExpenses,
    totalReceipts,
    netCash: totalReceipts - totalExpenses,
    budgetRemaining: anyBudget ? budgetBase - totalExpenses : null,
    transactionCount: transactions.length,
  };
}

/** One project's finance cards (PO, invoices, receipts) from the live backend. */
export async function getFinance(
  projectId: string,
): Promise<import("@/lib/project-finance").ProjectFinance | null> {
  if (backend() === "demo") {
    const { getDemoFinance } = await import("@/lib/data/demo");
    return getDemoFinance(projectId);
  }
  if (backend() === "google") {
    const { getProjectFinance } = await import("@/lib/google-sheets/repository");
    return getProjectFinance(projectId);
  }
  return null;
}

/**
 * Save one project's finance (PO, invoices, receipts) and mirror it into the
 * Excel workbook so the backup carries the same PO / invoice / receipt rows.
 */
export async function saveFinance(
  finance: import("@/lib/project-finance").ProjectFinance,
  enteredBy: string,
): Promise<void> {
  if (backend() === "demo") {
    const { saveDemoFinance } = await import("@/lib/data/demo");
    await saveDemoFinance(finance);
    return;
  }
  if (backend() === "google") {
    const { saveProjectFinance } = await import("@/lib/google-sheets/repository");
    await saveProjectFinance(finance, enteredBy);
    const { mirrorFinance } = await import("@/lib/excel/mirror");
    await mirrorFinance(finance, enteredBy);
    return;
  }
  throw new Error("Finance editing needs the Google Sheets backend");
}

export function newTransactionId(projectId: string): string {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TXN-${projectId.replace(/^PRJ-/, "")}-${stamp}-${rand}`;
}
