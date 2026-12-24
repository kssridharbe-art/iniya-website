import Link from "next/link";
import { requireUser, canManageProjects } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";
import { NewProjectForm } from "@/components/NewProjectForm";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Projects">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let summary: Awaited<ReturnType<typeof summarize>> | null = null;
  try {
    const [projects, transactions, financeReceipts] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinanceReceiptsByProject(),
    ]);
    summary = summarize(projects, transactions, financeReceipts);
  } catch (e) {
    console.error("Projects load failed", e);
  }

  return (
    <AppShell
      user={user}
      projects={summary?.projects.map((p) => p.project) ?? []}
      title="Projects"
    >
      <h1 className="mb-3 text-2xl font-bold text-white">Projects</h1>
      {canManageProjects(user) && <NewProjectForm />}
      {!summary ? (
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read projects from the workbook.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {summary.projects.map((p) => {
            const base = p.project.approvedBudget ?? p.project.contractValue;
            const used = pct(p.expenses, base);
            return (
              <section
                key={p.project.projectId}
                className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
              >
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold text-white">
                    {p.project.projectName}
                  </h2>
                  <span className="text-[11px] text-slate-500">
                    {p.project.projectId}
                  </span>
                </div>
                {(p.project.projectStatus || "").toLowerCase() === "completed" && (
                  <span className="mt-1 inline-block rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    ✓ Completed
                  </span>
                )}
                <p className="text-xs text-slate-400">
                  {p.project.client} · {p.project.location}
                </p>
                <div className="mt-3 space-y-1 text-sm text-slate-300">
                  <p>
                    PO value: <b>{rs(p.project.contractValue)}</b>
                  </p>
                  <p>
                    Invoice raised: <b>{rs(p.project.approvedBudget)}</b>
                  </p>
                  <p>
                    Expenses: <b>{rs(p.expenses)}</b>
                    {used !== null ? ` (${used}% used)` : ""}
                  </p>
                </div>
                <Link
                  className="mt-3 block rounded-lg bg-emerald-500 px-3 py-2 text-center text-xs font-semibold text-[#0a1019]"
                  href={`/projects/${p.project.projectId}`}
                >
                  {canManageProjects(user) ? "View project" : "View project"}
                </Link>
                {canManageProjects(user) && (
                  <Link
                    className="mt-2 block rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-center text-xs font-semibold text-slate-300"
                    href={`/projects/${p.project.projectId}/edit`}
                  >
                    Edit project
                  </Link>
                )}
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
