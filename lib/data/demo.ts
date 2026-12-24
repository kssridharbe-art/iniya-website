import mock from "@/lib/data/mock-data.json";
import { seedFinance, type ProjectFinance } from "@/lib/project-finance";
import type { StoredDocument } from "@/lib/documents-sheet";
import type { AppUser, Category, Project, Split, Transaction } from "@/types";

/**
 * Demo mode: serves the snapshot of the real workbook (exported 2026-12-22)
 * so the UI can be previewed without Google/Microsoft credentials.
 * Writes are kept in memory only and are lost on restart.
 */

const state = {
  projects: JSON.parse(JSON.stringify(mock.projects)) as Project[],
  categories: mock.categories as Category[],
  users: mock.users as AppUser[],
  transactions: JSON.parse(JSON.stringify(mock.transactions)) as Transaction[],
  splits: [] as Split[],
  finance: {} as Record<string, ProjectFinance>,
};

export async function getProjects(): Promise<Project[]> {
  return state.projects;
}

export async function getTransactions(): Promise<Transaction[]> {
  return state.transactions;
}

export async function getCategories(): Promise<Category[]> {
  return state.categories;
}

export async function getUsers(): Promise<AppUser[]> {
  return state.users;
}

export async function appendTransaction(t: Transaction): Promise<void> {
  state.transactions.push(t);
}

export async function setUserPassword(
  email: string,
  passwordHash: string,
): Promise<boolean> {
  const u = state.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u) return false;
  u.passwordHash = passwordHash;
  return true;
}

export async function setUserRole(
  email: string,
  role: AppUser["role"],
): Promise<boolean> {
  const u = state.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u) return false;
  u.role = role;
  return true;
}

export async function getSplits(): Promise<Split[]> {
  return state.splits;
}

export async function appendSplit(s: Split): Promise<void> {
  state.splits.push(s);
}

export async function updateSplitRemarks(
  splitId: string,
  remarks: string,
): Promise<boolean> {
  const s = state.splits.find((x) => x.splitId === splitId);
  if (!s) return false;
  s.remarks = remarks;
  return true;
}

export async function appendProject(p: Project): Promise<void> {
  state.projects.push(p);
}

export async function updateProjectRow(
  projectId: string,
  patch: Partial<Project>,
): Promise<void> {
  const p = state.projects.find((x) => x.projectId === projectId);
  if (!p) throw new Error(`Project ${projectId} not found`);
  Object.assign(p, patch);
}

export async function deleteDemoProject(
  projectId: string,
): Promise<{ project: number; transactions: number; finance: number; documents: number }> {
  const beforeP = state.projects.length;
  state.projects = state.projects.filter((p) => p.projectId !== projectId);
  const beforeT = state.transactions.length;
  state.transactions = state.transactions.filter((t) => t.projectId !== projectId);
  delete state.finance[projectId];
  return {
    project: beforeP - state.projects.length,
    transactions: beforeT - state.transactions.length,
    finance: 0,
    documents: 0,
  };
}

export async function getDemoFinance(
  projectId: string,
): Promise<ProjectFinance> {
  return state.finance[projectId] ?? seedFinance(projectId);
}

export async function saveDemoFinance(finance: ProjectFinance): Promise<void> {
  state.finance[finance.projectId] = finance;
}

// Shared across route bundles in dev so the upload route and the file route
// see the same in-memory store.
const g = globalThis as unknown as {
  __demoDocuments?: Map<string, { doc: StoredDocument; bytes?: Buffer }>;
};
const demoDocuments =
  g.__demoDocuments ?? (g.__demoDocuments = new Map());

export async function getDemoDocuments(projectId: string): Promise<StoredDocument[]> {
  return [...demoDocuments.values()]
    .map((d) => d.doc)
    .filter((d) => d.projectId === projectId)
    .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
}

export async function saveDemoDocument(
  doc: StoredDocument,
  bytes?: Buffer,
): Promise<void> {
  const prev = demoDocuments.get(doc.id);
  const next: StoredDocument = bytes
    ? { ...doc, driveFileId: `demo-${doc.id}`, driveLink: "" }
    : {
        ...doc,
        driveFileId: prev?.doc.driveFileId ?? "",
        driveLink: prev?.doc.driveLink ?? "",
      };
  demoDocuments.set(doc.id, { doc: next, bytes: bytes ?? prev?.bytes });
}

export async function deleteDemoDocument(id: string): Promise<void> {
  demoDocuments.delete(id);
}

export async function getDemoDocumentFile(
  id: string,
): Promise<{ bytes: Buffer; mime: string; fileName: string } | null> {
  const hit = demoDocuments.get(id);
  if (!hit?.bytes) return null;
  return { bytes: hit.bytes, mime: hit.doc.mime, fileName: hit.doc.fileName };
}

