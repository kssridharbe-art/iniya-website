import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, canManageProjects, canAccessProject } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { getProjects } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { ProjectEditor } from "@/components/ProjectEditor";
import { ProjectActions } from "@/components/ProjectActions";

export const dynamic = "force-dynamic";

/**
 * Project edit page: the one place to change a project's settings, mark it
 * completed, or delete it. Kept separate from the dashboard so the complete /
 * delete buttons are never one stray tap away from the project cards.
 */
export default async function ProjectEditPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Edit Project">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  if (!canAccessProject(user, projectId)) {
    return (
      <AppShell user={user} projects={[]} title="Edit Project">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          You are not assigned to this project.
        </div>
      </AppShell>
    );
  }

  let projects;
  let project;
  try {
    projects = await getProjects();
    project = projects.find((p) => p.projectId === projectId);
    if (!project) notFound();
  } catch (e) {
    console.error("Project edit load failed", e);
    return (
      <AppShell user={user} projects={[]} title="Edit Project">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the project from the workbook.
        </div>
      </AppShell>
    );
  }

  const canEdit = canManageProjects(user);

  return (
    <AppShell
      user={user}
      projects={projects}
      activeProjectId={projectId}
      title="Edit Project"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-white">Edit project</h1>
          <p className="text-xs text-slate-400">
            {project.projectName} · {project.projectId}
          </p>
        </div>
        <Link
          href={`/projects/${projectId}`}
          className="rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-xs font-semibold text-slate-300"
        >
          ← Back to dashboard
        </Link>
      </div>

      {!canEdit && (
        <div className="card mb-3 text-sm text-slate-300">
          You have view-only access. Ask an Admin or Accountant to change this
          project.
        </div>
      )}

      <ProjectEditor project={project} canEdit={canEdit} />

      <div className="mt-4">
        <ProjectActions project={project} canEdit={canEdit} />
      </div>
    </AppShell>
  );
}
