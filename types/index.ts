export type Role = "Admin" | "Accountant" | "Site Engineer" | "Viewer";

export interface AppUser {
  userId: string;
  fullName: string;
  email: string;
  role: Role;
  assignedProjectIds: string[];
  active: boolean;
  passwordHash?: string;
}

export interface Project {
  projectId: string;
  projectName: string;
  client: string;
  location: string;
  contractValue: number | null;
  approvedBudget: number | null;
  startDate: string;
  targetCompletion: string;
  projectStatus: string;
  notes: string;
}

export type TransactionType = "Expense" | "Income";

export interface Transaction {
  transactionId: string;
  transactionDate: string;
  projectId: string;
  projectName: string;
  transactionType: TransactionType;
  category: string;
  payeeOrCustomer: string;
  description: string;
  amount: number;
  paymentMode: string;
  paymentStatus: string;
  enteredBy: string;
  billProofLink: string;
  remarks: string;
  sourceSheet: string;
  sourceCell: string;
  reviewStatus: string;
}

export interface Split {
  splitId: string;
  transactionId: string;
  payee: string;
  amount: number;
  reason: string;
  remarks: string;
  enteredBy: string;
  enteredAt: string;
}

export interface Category {
  categoryId: string;
  transactionType: TransactionType;
  categoryName: string;
  active: boolean;
}

export interface ProjectSummary {
  project: Project;
  /** PO basic (without GST), null when no PO is recorded. */
  poBasic?: number | null;
  expenses: number;
  receipts: number;
  supplierPayments: number;
  outstanding: number | null;
  budgetRemaining: number | null;
  netCash: number;
  transactionCount: number;
  byCategory: { category: string; amount: number }[];
  lastActivity: string | null;
}

export interface CompanySummary {
  projects: ProjectSummary[];
  totalContractValue: number;
  totalExpenses: number;
  totalReceipts: number;
  netCash: number;
  budgetRemaining: number | null;
  transactionCount: number;
}
