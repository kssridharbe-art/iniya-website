import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  try {
    const [projects, transactions, financeReceipts] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinanceReceiptsByProject(),
    ]);

    const summary = summarize(projects, transactions, financeReceipts);
    return NextResponse.json(summary);
  } catch (e) {
    console.error("Dashboard read failed", e);
    return NextResponse.json(
      { error: "Could not read the workbook" },
      { status: 502 },
    );
  }
}
