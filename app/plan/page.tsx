import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs, pct } from "@/lib/format";

export const dynamic = "force-dynamic";

function daysBetween(a: string, b: string): number | null {
  const start = Date.parse(a);
  const end = Date.parse(b);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86400000);
}

export default async function PlanPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Planning & Scheduling">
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
    console.error("Plan load failed", e);
  }

  if (!summary) {
    return (
      <AppShell user={user} projects={[]} title="Planning & Scheduling">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the workbook.
        </div>
      </AppShell>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <AppShell
      user={user}
      projects={summary.projects.map((p) => p.project)}
      title="Planning & Scheduling"
    >
      <h1 className="mb-1 text-2xl font-bold text-white">Planning &amp; Scheduling</h1>
      <p className="mb-4 text-[11px] text-slate-500">
        Timeline and budget position for every project. Dates come from the
        workbook; today is {today}.
      </p>

      <div className="space-y-4">
        {summary.projects.map((p) => {
          const base = p.project.approvedBudget ?? p.project.contractValue;
          const used = pct(p.expenses, base);
          const totalDays = daysBetween(p.project.startDate, p.project.targetCompletion);
          const elapsed = daysBetween(p.project.startDate, today);
          const remainingDays =
            totalDays !== null && elapsed !== null ? totalDays - elapsed : null;
          const timePct =
            totalDays !== null && totalDays > 0 && elapsed !== null
              ? Math.max(0, Math.min(100, Math.round((elapsed / totalDays) * 100)))
              : null;

          return (
            <section
              key={p.project.projectId}
              className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {p.project.projectName}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {p.project.projectId} · {p.project.client || "—"} ·{" "}
                    {p.project.location || "—"}
                  </p>
                </div>
                <span className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  {p.project.projectStatus || "Active"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Start
                  </p>
                  <p className="tabular mt-0.5 font-semibold text-slate-200">
                    {p.project.startDate || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Target completion
                  </p>
                  <p className="tabular mt-0.5 font-semibold text-slate-200">
                    {p.project.targetCompletion || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Days left
                  </p>
                  <p
                    className="tabular mt-0.5 font-semibold"
                    style={{
                      color:
                        remainingDays === null
                          ? "#94a3b8"
                          : remainingDays < 0
                            ? "#fb7185"
                            : remainingDays < 30
                              ? "#f59e0b"
                              : "#34d399",
                    }}
                  >
                    {remainingDays === null
                      ? "—"
                      : remainingDays < 0
                        ? `${Math.abs(remainingDays)} overdue`
                        : String(remainingDays)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Budget used
                  </p>
                  <p className="tabular mt-0.5 font-semibold text-slate-200">
                    {used === null ? "not set" : `${used}%`}
                  </p>
                </div>
              </div>

              {timePct !== null && (
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-[10px] text-slate-500">
                    <span>Timeline elapsed</span>
                    <span>{timePct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#1e2a3d]">
                    <div
                      className="h-full rounded-full bg-sky-400"
                      style={{ width: `${timePct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/projects/${p.project.projectId}`}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-[#0a1019]"
                >
                  Open dashboard
                </Link>
                <a
                  href={`/api/export?projectId=${encodeURIComponent(p.project.projectId)}&format=xlsx`}
                  className="rounded-lg border border-[#22304a] px-3 py-1.5 text-[11px] font-semibold text-slate-300"
                >
                  Excel
                </a>
                <a
                  href={`/api/export?projectId=${encodeURIComponent(p.project.projectId)}&format=pdf`}
                  className="rounded-lg border border-[#22304a] px-3 py-1.5 text-[11px] font-semibold text-slate-300"
                >
                  PDF
                </a>
              </div>
            </section>
          );
        })}
      </div>
    </AppShell>
  );
}
