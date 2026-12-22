import { NextResponse } from "next/server";
import { getCurrentUser, canAccessProject, canWrite } from "@/lib/auth/current-user";
import {
  appendTransaction,
  getProjects,
  getTransactions,
  newTransactionId,
} from "@/lib/excel/repository";
import { transactionInputSchema } from "@/lib/validation/schemas";
import { isConfigured } from "@/lib/env";
import type { Transaction } from "@/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  try {
    const transactions = await getTransactions();
    const visible = transactions.filter((t) => canAccessProject(user, t.projectId));
    visible.sort((a, b) => (a.transactionDate < b.transactionDate ? 1 : -1));
    return NextResponse.json({ transactions: visible.slice(0, 200) });
  } catch (e) {
    console.error("Transaction read failed", e);
    return NextResponse.json({ error: "Could not read transactions" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "You do not have permission to add entries" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = transactionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }
  const input = parsed.data;

  if (!canAccessProject(user, input.projectId)) {
    return NextResponse.json({ error: "Not assigned to this project" }, { status: 403 });
  }

  try {
    const [projects, existing] = await Promise.all([
      getProjects(),
      getTransactions(),
    ]);
    const project = projects.find((p) => p.projectId === input.projectId);
    if (!project) {
      return NextResponse.json({ error: "Unknown project" }, { status: 400 });
    }

    // Duplicate protection: same idempotency key already written, or an
    // identical transaction (date, project, type, amount, payee) within the
    // same day.
    const duplicate = existing.find(
      (t) =>
        t.remarks.includes(`idem:${input.idempotencyKey}`) ||
        (t.transactionDate === input.transactionDate &&
          t.projectId === input.projectId &&
          t.transactionType === input.transactionType &&
          t.amount === input.amount &&
          t.payeeOrCustomer.toLowerCase() === input.payeeOrCustomer.toLowerCase() &&
          t.category === input.category),
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "Duplicate entry detected", transactionId: duplicate.transactionId },
        { status: 409 },
      );
    }

    const transaction: Transaction = {
      transactionId: newTransactionId(input.projectId),
      transactionDate: input.transactionDate,
      projectId: input.projectId,
      projectName: project.projectName,
      transactionType: input.transactionType,
      category: input.category,
      payeeOrCustomer: input.payeeOrCustomer,
      description: input.description,
      amount: input.amount,
      paymentMode: input.paymentMode,
      paymentStatus: input.paymentStatus,
      enteredBy: user.email,
      billProofLink: input.billProofLink,
      remarks: `${input.remarks}${input.remarks ? " " : ""}idem:${input.idempotencyKey}`.trim(),
      sourceSheet: "Web App",
      sourceCell: "",
      reviewStatus: "New",
    };

    await appendTransaction(transaction);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (e) {
    console.error("Transaction write failed", e);
    return NextResponse.json(
      { error: "Could not write to the workbook. Try again." },
      { status: 502 },
    );
  }
}
