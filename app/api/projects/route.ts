import { NextResponse } from "next/server";
import { getCurrentUser, canManageProjects } from "@/lib/auth/current-user";
import { getProjects, getTransactions, summarize } from "@/lib/excel/repository";
import { projectUpdateSchema } from "@/lib/validation/schemas";
import { isConfigured } from "@/lib/env";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }
  try {
    const [projects, transactions] = await Promise.all([
      getProjects(),
      getTransactions(),
    ]);
    return NextResponse.json({ projects, summary: summarize(projects, transactions) });
  } catch (e) {
    console.error("Project read failed", e);
    return NextResponse.json({ error: "Could not read projects" }, { status: 502 });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageProjects(user)) {
    return NextResponse.json({ error: "Only Admin or Accountant can edit projects" }, { status: 403 });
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
  const parsed = projectUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const { updateTableRow, readTableRows } = await import("@/lib/excel/workbook");
    const rows = await readTableRows("tblProjects");
    const hit = rows.find((r) => String(r.values[0]).trim() === parsed.data.projectId);
    if (!hit) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const v = hit.values;
    const updated = [
      String(v[0] ?? ""),
      String(v[1] ?? ""),
      parsed.data.client ?? String(v[2] ?? ""),
      String(v[3] ?? ""),
      parsed.data.contractValue ?? "",
      parsed.data.approvedBudget ?? "",
      parsed.data.startDate ?? String(v[6] ?? ""),
      parsed.data.targetCompletion ?? String(v[7] ?? ""),
      parsed.data.projectStatus ?? String(v[8] ?? ""),
      parsed.data.notes ?? String(v[9] ?? ""),
    ];
    const { serializeWrite } = await import("@/lib/excel/workbook");
    await serializeWrite(async () => {
      await updateTableRow("tblProjects", hit.index, updated);
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Project write failed", e);
    return NextResponse.json({ error: "Could not update the workbook" }, { status: 502 });
  }
}
