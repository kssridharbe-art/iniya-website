import { NextResponse } from "next/server";
import { getCurrentUser, canWrite } from "@/lib/auth/current-user";
import { isConfigured } from "@/lib/env";
import { backend } from "@/lib/data";
import type { ProjectFinance } from "@/lib/project-finance";

/**
 * Project finance cards (PO, invoices raised, receipts).
 * Stored in the Google Sheets "Finance" tab so every device sees the same
 * figures. Falls back to the in-memory demo store in demo mode.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const projectId = (url.searchParams.get("projectId") ?? "").trim();
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  try {
    if (backend() === "demo") {
      const { getDemoFinance } = await import("@/lib/data/demo");
      return NextResponse.json({ finance: await getDemoFinance(projectId) });
    }
    if (backend() === "google") {
      const { getProjectFinance } = await import("@/lib/google-sheets/repository");
      const finance = await getProjectFinance(projectId);
      return NextResponse.json({ finance });
    }
    // OneDrive Excel has no Finance table yet: report none so the client
    // falls back to its local copy.
    return NextResponse.json({ finance: null });
  } catch (e) {
    console.error("Finance read failed", e);
    return NextResponse.json({ error: "Could not read finance" }, { status: 502 });
  }
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "View-only users cannot edit" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let body: { finance?: ProjectFinance };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const finance = body.finance;
  if (!finance || !finance.projectId) {
    return NextResponse.json({ error: "finance.projectId is required" }, { status: 400 });
  }

  try {
    if (backend() === "demo") {
      const { saveDemoFinance } = await import("@/lib/data/demo");
      await saveDemoFinance(finance);
      return NextResponse.json({ ok: true });
    }
    if (backend() === "google") {
      const { saveProjectFinance } = await import("@/lib/google-sheets/repository");
      await saveProjectFinance(finance, user.email);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json(
      { error: "Finance editing needs the Google Sheets backend" },
      { status: 501 },
    );
  } catch (e) {
    console.error("Finance write failed", e);
    return NextResponse.json({ error: "Could not save finance" }, { status: 502 });
  }
}
