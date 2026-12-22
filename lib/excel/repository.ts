import {
  appendTableRow,
  readTableRows,
  serializeWrite,
  updateTableRow,
} from "@/lib/excel/workbook";
import type {
  AppUser,
  Category,
  CompanySummary,
  Project,
  ProjectSummary,
  Role,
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

function excelDate(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "string") {
    // Excel may return "2026-03-01T00:00:00Z" or "01-Mar-2026"
    const iso = v.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const parsed = new Date(v);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return v;
  }
  if (typeof v === "number") {
    // Excel serial date
    const ms = Math.round((v - 25569) * 86400 * 1000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  return "";
}

export async function getProjects(): Promise<Project[]> {
  const rows = await readTableRows("tblProjects");
  return rows
    .map(({ values: v }) => ({
      projectId: str(v[0]),
      projectName: str(v[1]),
      client: str(v[2]),
      location: str(v[3]),
      contractValue: num(v[4]),
      approvedBudget: num(v[5]),
      startDate: excelDate(v[6]),
      targetCompletion: excelDate(v[7]),
      projectStatus: str(v[8]),
      notes: str(v[9]),
    }))
    .filter((p) => p.projectId);
}

export async function getTransactions(): Promise<Transaction[]> {
  const rows = await readTableRows("tblTransactions");
  return rows
    .map(({ values: v }) => ({
      transactionId: str(v[0]),
      transactionDate: excelDate(v[1]),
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
  const rows = await readTableRows("tblCategories");
  return rows
    .map(({ values: v }) => ({
      categoryId: str(v[0]),
      transactionType: (str(v[1]) === "Income" ? "Income" : "Expense") as TransactionType,
      categoryName: str(v[2]),
      active: str(v[3]).toLowerCase() !== "no",
    }))
    .filter((c) => c.categoryName);
}

export async function getUsers(): Promise<AppUser[]> {
  const rows = await readTableRows("tblUsers");
  return rows
    .map(({ values: v }) => ({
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

export async function appendTransaction(t: Transaction): Promise<void> {
  await serializeWrite(async () => {
    await appendTableRow("tblTransactions", transactionToRow(t));
  });
}

export async function setUserPassword(
  email: string,
  passwordHash: string,
): Promise<boolean> {
  return serializeWrite(async () => {
    const rows = await readTableRows("tblUsers");
    const hit = rows.find(
      (r) => str(r.values[2]).toLowerCase() === email.toLowerCase(),
    );
    if (!hit) return false;
    const v = hit.values;
    const updated = [
      str(v[0]),
      str(v[1]),
      str(v[2]),
      str(v[3]),
      str(v[4]),
      str(v[5]),
      passwordHash,
    ];
    await updateTableRow("tblUsers", hit.index, updated);
    return true;
  });
}

export async function updateTransactionRow(
  rowIndex: number,
  t: Transaction,
): Promise<void> {
  await serializeWrite(async () => {
    await updateTableRow("tblTransactions", rowIndex, transactionToRow(t));
  });
}

export async function findTransactionRowIndex(
  transactionId: string,
): Promise<number | null> {
  const rows = await readTableRows("tblTransactions");
  const hit = rows.find((r) => str(r.values[0]) === transactionId);
  return hit ? hit.index : null;
}

export function newTransactionId(projectId: string): string {
  const now = new Date();
  const stamp = now
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TXN-${projectId.replace(/^PRJ-/, "")}-${stamp}-${rand}`;
}

export function summarize(projects: Project[], transactions: Transaction[]): CompanySummary {
  const summaries: ProjectSummary[] = projects.map((project) => {
    const rows = transactions.filter((t) => t.projectId === project.projectId);
    const expenses = rows
      .filter((t) => t.transactionType === "Expense")
      .reduce((s, t) => s + t.amount, 0);
    const receipts = rows
      .filter((t) => t.transactionType === "Income")
      .reduce((s, t) => s + t.amount, 0);
    const supplierPayments = rows
      .filter((t) => t.transactionType === "Expense" && t.paymentStatus !== "Unpaid")
      .reduce((s, t) => s + t.amount, 0);
    const unpaid = rows
      .filter((t) => t.transactionType === "Expense" && t.paymentStatus === "Unpaid")
      .reduce((s, t) => s + t.amount, 0);

    const byCategoryMap = new Map<string, number>();
    for (const t of rows) {
      if (t.transactionType !== "Expense") continue;
      byCategoryMap.set(t.category || "Other", (byCategoryMap.get(t.category || "Other") ?? 0) + t.amount);
    }
    const byCategory = [...byCategoryMap.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const dates = rows.map((r) => r.transactionDate).filter(Boolean).sort();
    const budgetBase = project.approvedBudget ?? project.contractValue;

    return {
      project,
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

  const totalContractValue = projects.reduce(
    (s, p) => s + (p.contractValue ?? 0),
    0,
  );
  const totalExpenses = summaries.reduce((s, p) => s + p.expenses, 0);
  const totalReceipts = summaries.reduce((s, p) => s + p.receipts, 0);
  const budgetBase = projects.reduce(
    (s, p) => s + (p.approvedBudget ?? p.contractValue ?? 0),
    0,
  );
  const anyBudget = projects.some((p) => (p.approvedBudget ?? p.contractValue) !== null);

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
