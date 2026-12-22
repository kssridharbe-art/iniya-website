import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getProjects, getTransactions, summarize } from "@/lib/excel/repository";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <Shell user={user} active="/dashboard">
        <div className="card">
          <p className="font-semibold">Workbook not connected</p>
          <p className="muted mt-1 text-sm">
            Add the Microsoft and OneDrive environment variables in Vercel and
            redeploy.
          </p>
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
    const visible =
      user.role === "Site Engineer"
        ? projects.filter(
            (p) =>
              user.assignedProjectIds.includes(p.projectId) ||
              user.assignedProjectIds.includes("ALL"),
          )
        : projects;
    summary = summarize(visible, transactions);
  } catch (e) {
    console.error("Dashboard load failed", e);
    return (
      <Shell user={user} active="/dashboard">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          <p className="font-semibold" style={{ color: "var(--bad)" }}>
            Could not read the workbook
          </p>
          <p className="muted mt-1 text-sm">
            Check the OneDrive workbook connection and try again.
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/dashboard">
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="card">
          <p className="muted text-xs">Contract value</p>
          <p className="tabular text-lg font-bold">
            {rs(summary.totalContractValue)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs">Net cash movement</p>
          <p
            className="tabular text-lg font-bold"
            style={{ color: summary.netCash < 0 ? "var(--bad)" : "var(--good)" }}
          >
            {rs(summary.netCash)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs">Total expenses</p>
          <p className="tabular text-lg font-bold">{rs(summary.totalExpenses)}</p>
        </div>
        <div className="card">
          <p className="muted text-xs">Customer receipts</p>
          <p className="tabular text-lg font-bold">{rs(summary.totalReceipts)}</p>
        </div>
      </div>

      {summary.projects.map((p) => {
        const budgetBase = p.project.approvedBudget ?? p.project.contractValue;
        const used = pct(p.expenses, budgetBase);
        return (
          <section key={p.project.projectId} className="card mb-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">{p.project.projectName}</h2>
              <span className="muted text-xs">{p.project.projectStatus}</span>
            </div>
            <p className="muted text-xs">
              {p.project.client} · {p.project.location}
            </p>

            <p className="muted mt-3 text-xs">Net cash (receipts − expenses)</p>
            <p
              className="tabular text-2xl font-bold"
              style={{ color: p.netCash < 0 ? "var(--bad)" : "var(--ink)" }}
            >
              {rs(p.netCash)}
            </p>

            <div className={`gauge mt-2 ${used !== null && used > 100 ? "over" : ""}`}>
              <i style={{ width: `${Math.min(used ?? 0, 100)}%` }} />
            </div>
            <p className="muted mt-1 text-xs">
              {budgetBase === null
                ? "Contract value and approved budget not set yet"
                : `${used}% of ${p.project.approvedBudget !== null ? "approved budget" : "contract value"} used`}
            </p>
            {used !== null && used >= 80 && (
              <p className="mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>
                Spending has passed 80% of the {p.project.approvedBudget !== null ? "approved budget" : "contract value"}.
              </p>
            )}

            <dl className="mt-3 text-sm">
              {[
                ["Contract value", p.project.contractValue],
                ["Approved budget", p.project.approvedBudget],
                ["Expenses", p.expenses],
                ["Customer receipts", p.receipts],
                ["Supplier payments", p.supplierPayments],
                ["Outstanding (unpaid)", p.outstanding],
                ["Budget remaining", p.budgetRemaining],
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

            {p.byCategory.length > 0 && (
              <>
                <h3 className="mt-4 mb-1 font-semibold">Expenses by category</h3>
                {p.byCategory.map((c) => (
                  <div
                    key={c.category}
                    className="tabular flex justify-between border-b py-1.5 text-sm"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <span>{c.category}</span>
                    <span>{rs(c.amount)}</span>
                  </div>
                ))}
              </>
            )}

            <p className="muted mt-3 text-xs">
              {p.transactionCount} transactions
              {p.lastActivity ? ` · last entry ${p.lastActivity}` : ""}
            </p>
            <Link
              className="btn mt-3 w-full text-sm"
              href={`/projects/${p.project.projectId}`}
            >
              Open project
            </Link>
          </section>
        );
      })}
    </Shell>
  );
}
