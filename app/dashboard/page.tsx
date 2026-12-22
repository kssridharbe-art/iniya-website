import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getProjects, getTransactions, summarize } from "@/lib/data";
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
            Add the Google Sheets or Microsoft environment variables in Vercel
            and redeploy.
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
            Check the workbook connection and try again.
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/dashboard">
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        {[
          ["Contract value", rs(summary.totalContractValue), "var(--ink)"],
          [
            "Net cash movement",
            rs(summary.netCash),
            summary.netCash < 0 ? "var(--bad)" : "var(--good)",
          ],
          ["Total expenses", rs(summary.totalExpenses), "var(--ink)"],
          ["Customer receipts", rs(summary.totalReceipts), "var(--ink)"],
        ].map(([label, value, color]) => (
          <div key={label} className="card">
            <p className="muted text-[11px] font-semibold uppercase tracking-wider">
              {label}
            </p>
            <p className="tabular mt-1 text-xl font-bold" style={{ color }}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {summary.projects.map((p) => {
        const budgetBase = p.project.approvedBudget ?? p.project.contractValue;
        const used = pct(p.expenses, budgetBase);
        return (
          <section key={p.project.projectId} className="card mb-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-white">
                {p.project.projectName}
              </h2>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                {p.project.projectStatus}
              </span>
            </div>
            <p className="muted text-xs">
              {p.project.client} · {p.project.location}
            </p>

            <p className="muted mt-4 text-[11px] font-semibold uppercase tracking-wider">
              Net cash (receipts − expenses)
            </p>
            <p
              className="tabular text-3xl font-bold"
              style={{ color: p.netCash < 0 ? "var(--bad)" : "var(--ink)" }}
            >
              {rs(p.netCash)}
            </p>

            <div className={`gauge mt-3 ${used !== null && used > 100 ? "over" : ""}`}>
              <i style={{ width: `${Math.min(used ?? 0, 100)}%` }} />
            </div>
            <p className="muted mt-1.5 text-xs">
              {budgetBase === null
                ? "Contract value and approved budget not set yet"
                : `${used}% of ${p.project.approvedBudget !== null ? "approved budget" : "contract value"} used`}
            </p>
            {used !== null && used >= 80 && (
              <p className="mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>
                Spending has passed 80% of the{" "}
                {p.project.approvedBudget !== null ? "approved budget" : "contract value"}.
              </p>
            )}

            <dl className="mt-4 text-sm">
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
                <h3 className="mt-4 mb-1 text-sm font-bold">Expenses by category</h3>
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
              className="btn mt-3 w-full"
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
