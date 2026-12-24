import { notFound } from "next/navigation";
import { requireUser, canManageProjects, canAccessProject } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";
import { ProjectEditor } from "@/components/ProjectEditor";
import { ProjectActions } from "@/components/ProjectActions";
import { ProjectDashboard } from "@/components/ProjectDashboard";
import { ProjectDocuments } from "@/components/ProjectDocuments";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Project Dashboard">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  if (!canAccessProject(user, projectId)) {
    return (
      <AppShell user={user} projects={[]} title="Project Dashboard">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          You are not assigned to this project.
        </div>
      </AppShell>
    );
  }

  let summary;
  let projects;
  let transactions;
  try {
    const financeReceipts = await getFinanceReceiptsByProject();
    [projects, transactions] = await Promise.all([
      getProjects(),
      getTransactions(),
    ]);
    const project = projects.find((p) => p.projectId === projectId);
    if (!project) notFound();
    summary = summarize([project], transactions, financeReceipts).projects[0];
  } catch (e) {
    console.error("Project detail load failed", e);
    return (
      <AppShell user={user} projects={[]} title="Project Dashboard">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the project from the workbook.
        </div>
      </AppShell>
    );
  }

  const allProjectRows = transactions
    .filter((t) => t.projectId === projectId)
    .sort((a, b) => (a.transactionDate < b.transactionDate ? 1 : -1));
  const projectRows = allProjectRows.slice(0, 12);

  return (
    <AppShell
      user={user}
      projects={projects}
      activeProjectId={projectId}
      title="Project Dashboard"
    >
      <ProjectDashboard
        summary={summary}
        recent={projectRows}
        transactions={allProjectRows}
        canEdit={canManageProjects(user)}
      />

      <div className="mt-4">
        <ProjectDocuments
          projectId={projectId}
          canEdit={canManageProjects(user)}
        />
      </div>

      {canManageProjects(user) && (
        <div className="mt-4">
          <ProjectEditor project={summary.project} canEdit />
        </div>
      )}

      <div className="mt-4">
        <ProjectActions
          project={summary.project}
          canEdit={canManageProjects(user)}
        />
      </div>
    </AppShell>
  );
}
