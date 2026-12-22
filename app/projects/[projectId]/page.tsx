import { notFound } from "next/navigation";
import { requireUser, canManageProjects, canAccessProject } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getProjects, getTransactions, summarize } from "@/lib/excel/repository";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";
import { ProjectEditor } from "@/components/ProjectEditor";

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
      <Shell user={user} active="/projects">
        <div className="card">Workbook not connected.</div>
      </Shell>
    );
  }

  if (!canAccessProject(user, projectId)) {
    return (
      <Shell user={user} active="/projects">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          You are not assigned to this project.
        </div>
      </Shell>
    );
  }

  let summary;
  try {
    const [projects, transactions] = await Promise.all([
      getProjects(),
      getTransactions(),
    ]);
    const project = projects.find((p) => p.projectId === projectId);
    if (!project) notFound();
    const s = summarize([project], transactions);
    summary = s.projects[0];
  } catch (e) {
    console.error("Project detail load failed", e);
    return (
      <Shell user={user} active="/projects">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the project from the workbook.
        </div>
      </Shell>
    );
  }

  const base = summary.project.approvedBudget ?? summary.project.contractValue;
  const used = pct(summary.expenses, base);

  return (
    <Shell user={user} active="/projects">
      <section className="card mb-3">
        <h2 className="text-xl font-bold">{summary.project.projectName}</h2>
        <p className="muted text-xs">
          {summary.project.projectId} · {summary.project.client} ·{" "}
          {summary.project.location}
        </p>

        <div className={`gauge mt-3 ${used !== null && used > 100 ? "over" : ""}`}>
          <i style={{ width: `${Math.min(used ?? 0, 100)}%` }} />
        </div>
        <p className="muted mt-1 text-xs">
          {base === null
            ? "Contract value and approved budget not set yet"
            : `${used}% of ${summary.project.approvedBudget !== null ? "approved budget" : "contract value"} used`}
        </p>

        <dl className="mt-3 text-sm">
          {[
            ["Contract value", summary.project.contractValue],
            ["Approved budget", summary.project.approvedBudget],
            ["Expenses", summary.expenses],
            ["Customer receipts", summary.receipts],
            ["Supplier payments", summary.supplierPayments],
            ["Outstanding (unpaid)", summary.outstanding],
            ["Budget remaining", summary.budgetRemaining],
            ["Net cash", summary.netCash],
          ].map(([label, value]) => (
            <div
              key={label as string}
              className="tabular flex justify-between border-b py-2"
              style={{ borderColor: "var(--line)" }}
            >
              <dt className="muted">{label}</dt>
              <dd className="font-semibold">{rs(value as number | null)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {canManageProjects(user) && (
        <ProjectEditor
          project={summary.project}
          canEdit
        />
      )}

      {summary.byCategory.length > 0 && (
        <section className="card">
          <h3 className="mb-2 font-bold">Expenses by category</h3>
          {summary.byCategory.map((c) => (
            <div
              key={c.category}
              className="tabular flex justify-between border-b py-1.5 text-sm"
              style={{ borderColor: "var(--line)" }}
            >
              <span>{c.category}</span>
              <span>{rs(c.amount)}</span>
            </div>
          ))}
        </section>
      )}
    </Shell>
  );
}
