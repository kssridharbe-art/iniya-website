import Link from "next/link";
import { requireUser, canManageProjects } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getProjects, getTransactions, summarize } from "@/lib/excel/repository";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <Shell user={user} active="/projects">
        <div className="card">Workbook not connected.</div>
      </Shell>
    );
  }

  let summary: Awaited<ReturnType<typeof summarize>> | null = null;
  try {
    const [projects, transactions] = await Promise.all([
      getProjects(),
      getTransactions(),
    ]);
    summary = summarize(projects, transactions);
  } catch (e) {
    console.error("Projects load failed", e);
  }

  return (
    <Shell user={user} active="/projects">
      {!summary ? (
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read projects from the workbook.
        </div>
      ) : (
        <>
          {summary.projects.map((p) => {
            const base = p.project.approvedBudget ?? p.project.contractValue;
            const used = pct(p.expenses, base);
            return (
              <section key={p.project.projectId} className="card mb-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold">{p.project.projectName}</h2>
                  <span className="muted text-xs">{p.project.projectId}</span>
                </div>
                <p className="muted text-xs">
                  {p.project.client} · {p.project.location}
                </p>
                <div className="mt-2 text-sm">
                  <p>
                    Contract value: <b>{rs(p.project.contractValue)}</b>
                  </p>
                  <p>
                    Approved budget: <b>{rs(p.project.approvedBudget)}</b>
                  </p>
                  <p>
                    Expenses: <b>{rs(p.expenses)}</b>
                    {used !== null ? ` (${used}% used)` : ""}
                  </p>
                </div>
                <Link
                  className="btn mt-3 w-full text-sm"
                  href={`/projects/${p.project.projectId}`}
                >
                  {canManageProjects(user) ? "View / edit project" : "View project"}
                </Link>
              </section>
            );
          })}
        </>
      )}
    </Shell>
  );
}
