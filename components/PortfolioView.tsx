"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CompanySummary, ProjectSummary } from "@/types";
import { rs, pct } from "@/lib/format";

function ring(percent: number) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(100, percent)) / 100 * c;
  return { r, c, filled };
}

function ProgressRing({ percent }: { percent: number }) {
  const { r, c, filled } = ring(percent);
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="#1e2a3d" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="#3b82f6"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${filled} ${c - filled}`}
        transform="rotate(-90 32 32)"
      />
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="#e2e8f0"
      >
        {Math.round(percent)}%
      </text>
    </svg>
  );
}

function barColor(percent: number | null) {
  if (percent === null) return "#f59e0b";
  if (percent > 100) return "#fb7185";
  if (percent >= 80) return "#f59e0b";
  return "#10b981";
}

function ProjectCard({
  p,
  canEdit,
}: {
  p: ProjectSummary;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"complete" | "delete" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const base = p.project.approvedBudget ?? p.project.contractValue;
  const used = pct(p.expenses, base);
  const completed = (p.project.projectStatus || "").toLowerCase() === "completed";

  async function setStatus(status: string) {
    setBusy("complete");
    setErr(null);
    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: p.project.projectId,
          contractValue: p.project.contractValue,
          approvedBudget: p.project.approvedBudget,
          client: p.project.client,
          startDate: p.project.startDate,
          targetCompletion: p.project.targetCompletion,
          projectStatus: status,
          notes: p.project.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error ?? "Could not update the project.");
        return;
      }
      router.refresh();
    } catch {
      setErr("Network error.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const ok = window.confirm(
      `Delete ${p.project.projectName} (${p.project.projectId})?\n\n` +
        "This removes the project and every transaction that belongs to it. " +
        "It cannot be undone.",
    );
    if (!ok) return;
    setBusy("delete");
    setErr(null);
    try {
      const res = await fetch(
        `/api/projects?projectId=${encodeURIComponent(p.project.projectId)}`,
        { method: "DELETE" },
      );
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error ?? "Could not delete the project.");
        return;
      }
      router.refresh();
    } catch {
      setErr("Network error.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-[#1b2637] bg-[#0b1220]">
      <div className="flex items-start gap-3 p-4">
        <ProgressRing percent={used ?? 0} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {p.project.projectStatus || "Active"}
            </span>
            {completed && (
              <span className="rounded-md border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                ✓ Completed
              </span>
            )}
            <span className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              ID {p.project.projectId}
            </span>
          </div>
          <h3 className="mt-1.5 truncate text-base font-bold text-white">
            {p.project.projectName}
          </h3>
          <p className="truncate text-[11px] text-slate-400">
            {p.project.location || p.project.client}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 text-[11px]">
        <div className="rounded-lg border border-[#1b2637] bg-[#0e1624] p-2">
          <p className="text-slate-500">Expenses</p>
          <p className="tabular font-semibold text-slate-200">{rs(p.expenses)}</p>
        </div>
        <div className="rounded-lg border border-[#1b2637] bg-[#0e1624] p-2">
          <p className="text-slate-500">Amount received</p>
          <p className="tabular font-semibold text-slate-200">{rs(p.receipts)}</p>
        </div>
        <div className="rounded-lg border border-[#1b2637] bg-[#0e1624] p-2">
          <p className="text-slate-500">Entries</p>
          <p className="tabular font-semibold text-slate-200">{p.transactionCount}</p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="mb-1 flex justify-between text-[11px] text-slate-400">
          <span>Budget used</span>
          <span>{used === null ? "not set" : `${used}%`}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#1e2a3d]">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.min(used ?? 0, 100)}%`,
              background: barColor(used),
            }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link
            className="rounded-lg bg-emerald-500 px-3 py-2 text-center text-xs font-semibold text-[#0a1019]"
            href={`/projects/${p.project.projectId}`}
          >
            Dashboard
          </Link>
          <Link
            className="rounded-lg bg-sky-500 px-3 py-2 text-center text-xs font-semibold text-[#0a1019]"
            href={`/transactions?project=${p.project.projectId}`}
          >
            Transactions
          </Link>
        </div>

        {canEdit && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStatus(completed ? "Active" : "Completed")}
              disabled={busy !== null}
              className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300 disabled:opacity-50"
            >
              {busy === "complete"
                ? "Saving…"
                : completed
                  ? "↺ Reopen"
                  : "✓ Mark completed"}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy !== null}
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 disabled:opacity-50"
            >
              {busy === "delete" ? "Deleting…" : "Delete"}
            </button>
          </div>
        )}
        {err && (
          <p className="mt-2 text-[11px]" style={{ color: "var(--bad)" }}>
            {err}
          </p>
        )}
      </div>
    </article>
  );
}

export function PortfolioView({
  summary,
  canEdit = false,
}: {
  summary: CompanySummary;
  canEdit?: boolean;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All Statuses");

  const statuses = useMemo(
    () => ["All Statuses", ...new Set(summary.projects.map((p) => p.project.projectStatus || "Active"))],
    [summary.projects],
  );

  const filtered = summary.projects.filter((p) => {
    const hay = `${p.project.projectName} ${p.project.projectId} ${p.project.location} ${p.project.client}`.toLowerCase();
    const matchQ = !q || hay.includes(q.toLowerCase());
    const matchS = status === "All Statuses" || (p.project.projectStatus || "Active") === status;
    return matchQ && matchS;
  });

  // Average of each project's own budget-used percentage, counting only
  // projects that have a budget set. Mixing total spend (all projects) with
  // total budget (budgeted projects only) inflates the figure.
  const usedPercents = summary.projects
    .map((p) => {
      const base = p.project.approvedBudget ?? p.project.contractValue;
      return base && base > 0 ? (p.expenses / base) * 100 : null;
    })
    .filter((v): v is number => v !== null);
  const avgUsed =
    usedPercents.length > 0
      ? Math.round(usedPercents.reduce((s, v) => s + v, 0) / usedPercents.length)
      : null;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <h2 className="text-lg font-bold text-white">Project Storage &amp; Workspace</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ["Projects", String(summary.projects.length)],
            ["Total spend", rs(summary.totalExpenses)],
            [
              "Avg budget used",
              avgUsed === null
                ? "—"
                : usedPercents.length < summary.projects.length
                  ? `${avgUsed}% (${usedPercents.length} of ${summary.projects.length} budgeted)`
                  : `${avgUsed}%`,
            ],
            ["Entries", String(summary.transactionCount)],
          ].map(([label, value]) => (
            <span
              key={label}
              className="rounded-full border border-[#22304a] bg-[#0e1624] px-3 py-1 text-xs text-slate-300"
            >
              {label} <b className="text-emerald-300">{value}</b>
            </span>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-slate-300">Spend by project</p>
          {summary.projects.map((p) => {
            const max = Math.max(...summary.projects.map((x) => x.expenses), 1);
            return (
              <div key={p.project.projectId} className="flex items-center gap-3 text-xs">
                <span className="w-28 shrink-0 truncate text-slate-400">
                  {p.project.projectName}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1e2a3d]">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${(p.expenses / max) * 100}%` }}
                  />
                </div>
                <span className="tabular w-24 shrink-0 text-right text-slate-300">
                  {rs(p.expenses)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <div className="flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects by name, location, client…"
            className="min-w-[200px] flex-1 rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-sm text-slate-200"
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {filtered.length} of {summary.projects.length} shown
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((p) => (
          <ProjectCard key={p.project.projectId} p={p} canEdit={canEdit} />
        ))}
      </div>
    </div>
  );
}
