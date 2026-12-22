import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { getCategories, getProjects } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { EntryForm } from "@/components/EntryForm";

export const dynamic = "force-dynamic";

export default async function NewTransactionPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Add Entry">
        <div className="card">Workbook not connected.</div>
      </AppShell>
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
      <AppShell user={user} projects={[]} title="Add Entry">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read projects and categories from the workbook.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} projects={projects} title="Add Entry">
      <h1 className="mb-3 text-2xl font-bold text-white">Add Entry</h1>
      <EntryForm
        projects={projects.map((p) => ({ id: p.projectId, name: p.projectName }))}
        categories={categories
          .filter((c) => c.active)
          .map((c) => ({ name: c.categoryName, type: c.transactionType }))}
      />
    </AppShell>
  );
}
