"use client";

import { useMemo, useState } from "react";
import { rs } from "@/lib/format";
import type { Project, Transaction } from "@/types";

export function TransactionList({
  rows,
  projects,
  initialProject,
}: {
  rows: Transaction[];
  projects: Project[];
  initialProject: string;
}) {
  const [project, setProject] = useState(initialProject);
  const [q, setQ] = useState("");
  const [type, setType] = useState("All types");

  const filtered = useMemo(
    () =>
      rows.filter((t) => {
        if (project && t.projectId !== project) return false;
        if (type !== "All types" && t.transactionType !== type) return false;
        if (q) {
          const hay = `${t.category} ${t.payeeOrCustomer} ${t.description} ${t.transactionId}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      }),
    [rows, project, type, q],
  );

  const shown = filtered.slice(0, 200);
  const total = filtered.reduce(
    (s, t) => s + (t.transactionType === "Income" ? t.amount : -t.amount),
    0,
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <h2 className="text-lg font-bold text-white">Transactions</h2>
        <p className="text-xs text-slate-400">
          {filtered.length} entries · net {rs(total)}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search category, payee, description…"
            className="min-w-[180px] flex-1 rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400"
          />
          <select
            value={project}
            onChange={(e) => setProject(e.target.value)}
            className="rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-sm text-slate-200"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.projectId} value={p.projectId}>
                {p.projectName}
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-sm text-slate-200"
          >
            {["All types", "Expense", "Income"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#1b2637] bg-[#0b1220]">
        {shown.length === 0 && (
          <p className="p-4 text-sm text-slate-500">No transactions match.</p>
        )}
        {shown.map((t) => (
          <div
            key={t.transactionId}
            className="flex items-start justify-between gap-3 border-b border-[#1b2637] px-4 py-3 text-sm last:border-0"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-200">
                {t.transactionDate} · {t.projectName}
              </p>
              <p className="truncate text-xs text-slate-400">
                {t.transactionType}: {t.category}
                {t.payeeOrCustomer ? ` · ${t.payeeOrCustomer}` : ""}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {t.transactionId} · {t.reviewStatus}
              </p>
            </div>
            <p
              className="tabular shrink-0 font-bold"
              style={{
                color: t.transactionType === "Income" ? "#34d399" : "#e2e8f0",
              }}
            >
              {t.transactionType === "Income" ? "+" : "−"}
              {rs(t.amount)}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
