import { requireUser } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getCategories, getProjects } from "@/lib/excel/repository";
import { isConfigured } from "@/lib/env";
import { EntryForm } from "@/components/EntryForm";

export const dynamic = "force-dynamic";

export default async function NewTransactionPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <Shell user={user} active="/transactions/new">
        <div className="card">Workbook not connected.</div>
      </Shell>
    );
  }

  let projects: Awaited<ReturnType<typeof getProjects>> = [];
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  let loadError = false;
  try {
    [projects, categories] = await Promise.all([getProjects(), getCategories()]);
    if (user.role === "Site Engineer") {
      projects = projects.filter(
        (p) =>
          user.assignedProjectIds.includes(p.projectId) ||
          user.assignedProjectIds.includes("ALL"),
      );
    }
  } catch (e) {
    console.error("Entry form load failed", e);
    loadError = true;
  }

  if (loadError) {
    return (
      <Shell user={user} active="/transactions/new">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read projects and categories from the workbook.
        </div>
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/transactions/new">
      <EntryForm
        projects={projects.map((p) => ({ id: p.projectId, name: p.projectName }))}
        categories={categories
          .filter((c) => c.active)
          .map((c) => ({ name: c.categoryName, type: c.transactionType }))}
      />
    </Shell>
  );
}
