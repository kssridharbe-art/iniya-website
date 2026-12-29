import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  getFinancePoByProject,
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
    const [projects, transactions, financeReceipts, financePo] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinanceReceiptsByProject(),
      getFinancePoByProject(),
    ]);

    const summary = summarize(projects, transactions, financeReceipts, financePo);
    return NextResponse.json(summary);
  } catch (e) {
    console.error("Dashboard read failed", e);
    return NextResponse.json(
      { error: "Could not read the workbook" },
      { status: 502 },
    );
  }
}
