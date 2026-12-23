import {
  PROJECT_DOCUMENTS,
  PROJECT_PO,
  PROJECT_RECEIPTS,
  type PoSummary,
} from "@/lib/project-documents";

export interface FinanceInvoice {
  id: string;
  number: string;
  date: string;
  basic: number;
}

export interface FinanceReceipt {
  id: string;
  date: string;
  amount: number;
}

export interface ProjectFinance {
  projectId: string;
  po: PoSummary | null;
  invoices: FinanceInvoice[];
  receipts: FinanceReceipt[];
}

/** GST at 18% on a basic amount, rounded to the rupee. */
export function gstOf(basic: number): number {
  return Math.round(basic * 0.18);
}

/** Seed data for projects that shipped with figures (Hosur / PRJ-002). */
export function seedFinance(projectId: string): ProjectFinance {
  const po = PROJECT_PO[projectId] ?? null;
  const docs = PROJECT_DOCUMENTS[projectId] ?? [];
  const invoices: FinanceInvoice[] = docs
    .filter((d) => d.kind === "Invoice")
    .map((d) => ({
      id: d.id,
      number: d.number,
      date: d.date,
      basic: d.basic ?? 0,
    }));
  const receipts: FinanceReceipt[] = (PROJECT_RECEIPTS[projectId] ?? []).map(
    (r, i) => ({ id: `RCP-${i + 1}`, date: r.date, amount: r.amount }),
  );
  return { projectId, po, invoices, receipts };
}

const DB_NAME = "iniya-finance";
const STORE = "finance";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "projectId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getProjectFinance(
  projectId: string,
): Promise<ProjectFinance> {
  if (typeof indexedDB === "undefined") return seedFinance(projectId);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(projectId);
    req.onsuccess = () => {
      const saved = req.result as ProjectFinance | undefined;
      resolve(saved ?? seedFinance(projectId));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectFinance(
  finance: ProjectFinance,
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(finance);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
