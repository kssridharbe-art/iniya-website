import { NextResponse } from "next/server";
import { getCurrentUser, canAccessProject, canWrite } from "@/lib/auth/current-user";
import { appendSplit, getSplits, getTransactions, updateSplitRemarks } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import type { Split } from "@/types";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const transactionId = url.searchParams.get("transactionId") ?? "";

  try {
    const splits = await getSplits();
    const visible = splits.filter((s) => !transactionId || s.transactionId === transactionId);
    return NextResponse.json({ splits: visible });
  } catch (e) {
    console.error("Split read failed", e);
    return NextResponse.json({ error: "Could not read splits" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "You cannot add splits" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let body: {
    transactionId?: string;
    payee?: string;
    amount?: number;
    reason?: string;
    remarks?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const transactionId = (body.transactionId ?? "").trim();
  const payee = (body.payee ?? "").trim();
  const reason = (body.reason ?? "").trim();
  const remarks = (body.remarks ?? "").trim();
  const amount = Number(body.amount ?? 0);

  if (!transactionId) {
    return NextResponse.json({ error: "transactionId is required" }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Amount must be greater than zero" }, { status: 400 });
  }

  try {
    const [transactions, existing] = await Promise.all([
      getTransactions(),
      getSplits(),
    ]);
    const parent = transactions.find((t) => t.transactionId === transactionId);
    if (!parent) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }
    if (!canAccessProject(user, parent.projectId)) {
      return NextResponse.json({ error: "Not assigned to this project" }, { status: 403 });
    }

    const already = existing
      .filter((s) => s.transactionId === transactionId)
      .reduce((sum, s) => sum + s.amount, 0);
    if (already + amount > parent.amount + 0.001) {
      return NextResponse.json(
        {
          error: `Splits would exceed the payment. ${parent.amount - already} left to allocate.`,
        },
        { status: 400 },
      );
    }

    const split: Split = {
      splitId: `SPL-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      transactionId,
      payee,
      amount,
      reason,
      remarks,
      enteredBy: user.email,
      enteredAt: new Date().toISOString(),
    };

    await appendSplit(split);
    return NextResponse.json({ split }, { status: 201 });
  } catch (e) {
    console.error("Split write failed", e);
    return NextResponse.json(
      { error: "Could not write the split to the workbook" },
      { status: 502 },
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "You cannot edit splits" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let body: { splitId?: string; remarks?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const splitId = (body.splitId ?? "").trim();
  const remarks = (body.remarks ?? "").trim();
  if (!splitId) {
    return NextResponse.json({ error: "splitId is required" }, { status: 400 });
  }

  try {
    const ok = await updateSplitRemarks(splitId, remarks);
    if (!ok) {
      return NextResponse.json({ error: "Split not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Split remarks update failed", e);
    return NextResponse.json(
      { error: "Could not update the split remarks" },
      { status: 502 },
    );
  }
}
