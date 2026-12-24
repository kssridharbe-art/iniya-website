import { NextResponse } from "next/server";
import { getCurrentUser, canManageProjects } from "@/lib/auth/current-user";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { projectCreateSchema, projectUpdateSchema } from "@/lib/validation/schemas";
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
    return NextResponse.json({
      projects,
      summary: summarize(projects, transactions, financeReceipts),
    });
  } catch (e) {
    console.error("Project read failed", e);
    return NextResponse.json({ error: "Could not read projects" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageProjects(user)) {
    return NextResponse.json({ error: "View-only users cannot create projects" }, { status: 403 });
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
  const parsed = projectCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const { getProjects, appendProject } = await import("@/lib/data");
    const existing = await getProjects();
    const nums = existing
      .map((p) => Number(String(p.projectId).replace(/^PRJ-/, "")))
      .filter((n) => Number.isFinite(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    const projectId = `PRJ-${String(next).padStart(3, "0")}`;

    await appendProject({
      projectId,
      projectName: parsed.data.projectName,
      client: parsed.data.client,
      location: parsed.data.location,
      contractValue: parsed.data.contractValue,
      approvedBudget: parsed.data.approvedBudget,
      startDate: parsed.data.startDate,
      targetCompletion: parsed.data.targetCompletion,
      projectStatus: parsed.data.projectStatus || "Active",
      notes: parsed.data.notes,
    });
    return NextResponse.json({ ok: true, projectId }, { status: 201 });
  } catch (e) {
    console.error("Project create failed", e);
    return NextResponse.json({ error: "Could not add the project to the workbook" }, { status: 502 });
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
    const { updateProject } = await import("@/lib/data");
    await updateProject(parsed.data.projectId, {
      client: parsed.data.client,
      contractValue: parsed.data.contractValue,
      approvedBudget: parsed.data.approvedBudget,
      startDate: parsed.data.startDate,
      targetCompletion: parsed.data.targetCompletion,
      projectStatus: parsed.data.projectStatus,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Project write failed", e);
    return NextResponse.json({ error: "Could not update the workbook" }, { status: 502 });
  }
}

/**
 * Delete a project and everything that belongs to it.
 *   DELETE /api/projects?projectId=PRJ-007
 * Removes the Projects row, its transactions, and its Finance / Documents rows.
 */
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageProjects(user)) {
    return NextResponse.json(
      { error: "Only Admin or Accountant can delete projects" },
      { status: 403 },
    );
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const projectId = (url.searchParams.get("projectId") ?? "").trim();
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  try {
    const { deleteProject } = await import("@/lib/data");
    const removed = await deleteProject(projectId);
    return NextResponse.json({ ok: true, projectId, removed });
  } catch (e) {
    console.error("Project delete failed", e);
    return NextResponse.json({ error: "Could not delete the project" }, { status: 502 });
  }
}
