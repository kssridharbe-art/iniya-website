import { z } from "zod";

export const transactionInputSchema = z.object({
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  projectId: z.string().min(1, "Select a project"),
  transactionType: z.enum(["Expense", "Income"]),
  category: z.string().min(1, "Select a category").max(80),
  payeeOrCustomer: z.string().max(120).default(""),
  description: z.string().max(300).default(""),
  amount: z.coerce.number().positive("Amount must be greater than zero").max(1_000_000_000),
  paymentMode: z.string().max(40).default("Cash"),
  paymentStatus: z.string().max(40).default("Paid"),
  billProofLink: z.string().max(500).default(""),
  remarks: z.string().max(300).default(""),
  idempotencyKey: z.string().min(8).max(120),
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const projectCreateSchema = z.object({
  projectName: z.string().min(1, "Project name is required").max(120),
  client: z.string().max(120).default(""),
  location: z.string().max(120).default(""),
  contractValue: z.coerce.number().nonnegative().nullable().default(null),
  approvedBudget: z.coerce.number().nonnegative().nullable().default(null),
  startDate: z.string().max(30).default(""),
  targetCompletion: z.string().max(30).default(""),
  projectStatus: z.string().max(40).default("Active"),
  notes: z.string().max(500).default(""),
});

export const projectUpdateSchema = z.object({
  projectId: z.string().min(1),
  contractValue: z.coerce.number().nonnegative().nullable(),
  approvedBudget: z.coerce.number().nonnegative().nullable(),
  client: z.string().max(120).optional(),
  startDate: z.string().max(30).optional(),
  targetCompletion: z.string().max(30).optional(),
  projectStatus: z.string().max(40).optional(),
  notes: z.string().max(500).optional(),
});
