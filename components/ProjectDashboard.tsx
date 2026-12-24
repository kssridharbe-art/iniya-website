"use client";

import { useState } from "react";
import { rs, pct } from "@/lib/format";
import { incomeTotals } from "@/lib/income-kind";
import type { ProjectSummary, Transaction } from "@/types";
import { CategoryBreakdown } from "@/components/CategoryBreakdown";
import {
  ProjectFinancePanel,
  type FinanceTotals,
} from "@/components/ProjectFinancePanel";

function Stat({
  label,
  value,
  sub,
  tone = "text-slate-100",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className={`tabular mt-1 text-xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

export function ProjectDashboard({
  summary,
  recent,
  transactions,
  canEdit = true,
}: {
  summary: ProjectSummary;
  recent: Transaction[];
  transactions: Transaction[];
  canEdit?: boolean;
}) {
  // Budget used is measured against the PO basic (without GST), the same
  // figure the finance gauges use. Falls back to the project record until the
  // finance card reports its figures.
  const [finance, setFinance] = useState<FinanceTotals | null>(null);
  const poBasic = finance?.poBasic ?? 0;
  const base =
    poBasic > 0
      ? poBasic
      : summary.project.approvedBudget ?? summary.project.contractValue;
  const used = pct(summary.expenses, base);
  // Income entries tagged "Amount received" count as money received alongside
  // the Finance-tab receipts, so a ₹1 lakh income entry shows in the total.
  const income = incomeTotals(transactions);



  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Project Dashboard</h1>

      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Project
        </p>
        <h2 className="mt-1 text-lg font-bold text-white">
          {summary.project.projectName}
        </h2>
        <p className="text-xs text-slate-400">
          {summary.project.location || summary.project.client}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Project ID
            </p>
            <span className="mt-1 inline-block rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 font-semibold text-emerald-300">
              {summary.project.projectId}
            </span>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Client
            </p>
            <p className="mt-1 font-semibold text-slate-200">
              {summary.project.client || "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Timeline
            </p>
            <p className="mt-1 tabular font-semibold text-slate-200">
              {summary.project.startDate || "—"} →{" "}
              {summary.project.targetCompletion || "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Status
            </p>
            <p className="mt-1 font-semibold text-emerald-300">
              {summary.project.projectStatus || "Active"}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#1b2637] bg-gradient-to-br from-[#0b1220] to-[#1a0f1a] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Project Health
        </p>
        <p
          className="mt-1 text-2xl font-bold"
          style={{ color: used !== null && used > 100 ? "#fb7185" : "#10b981" }}
        >
          {used === null
            ? "Not set"
            : used > 100
              ? "Over budget"
              : used >= 80
                ? "Watch"
                : "Healthy"}
        </p>
        <p className="text-xs text-slate-400">
          {summary.project.projectName}
        </p>
        <p className="text-[11px] text-slate-500">
          Data date {new Date().toISOString().slice(0, 10)}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#1e2a3d]">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.min(used ?? 0, 100)}%`,
              background: used !== null && used > 100 ? "#fb7185" : "#10b981",
            }}
          />
        </div>
        <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">
          Budget used
        </p>
      </section>

      <ProjectFinancePanel
        projectId={summary.project.projectId}
        canEdit={canEdit}
        onFinance={setFinance}
        incomeReceived={income.received}
        incomeInvoiced={income.invoiced}
        incomePo={income.po}
        incomeRows={income.receivedRows}
      />

      <div className="grid grid-cols-2 gap-3">
        <Stat
          label="PO value"
          value={rs(poBasic > 0 ? poBasic : summary.project.contractValue)}
        />
        <Stat
          label="Invoice raised"
          value={rs(
            finance && finance.invoicedBasic > 0
              ? finance.invoicedBasic
              : summary.project.approvedBudget,
          )}
        />
        <Stat label="Expenses" value={rs(summary.expenses)} />
        <Stat
          label="Amount received"
          // Before the finance card reports, summary.receipts already counts
          // every Income entry, so it is used as-is (no double count).
          value={rs(finance ? finance.received : summary.receipts)}
        />
        <Stat
          label="Net cash"
          value={rs(summary.netCash)}
          tone={summary.netCash < 0 ? "text-rose-400" : "text-emerald-300"}
        />
        <Stat
          label="Invoice remaining"
          value={rs(
            finance && poBasic > 0
              ? poBasic - finance.invoicedBasic
              : summary.budgetRemaining,
          )}
        />
        <Stat label="Supplier payments" value={rs(summary.supplierPayments)} />
        <Stat label="Outstanding (unpaid)" value={rs(summary.outstanding)} />
      </div>

      {summary.byCategory.length > 0 && (
        <CategoryBreakdown
          byCategory={summary.byCategory}
          transactions={transactions}
          canEdit={canEdit}
          projectId={summary.project.projectId}
        />
      )}

      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <h3 className="mb-2 text-sm font-bold text-white">Recent transactions</h3>
        {recent.length === 0 && (
          <p className="text-xs text-slate-500">No transactions yet.</p>
        )}
        {recent.map((t) => (
          <div
            key={t.transactionId}
            className="flex items-start justify-between gap-3 border-b border-[#1b2637] py-2 text-xs last:border-0"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-200">
                {t.transactionDate} · {t.category}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {t.payeeOrCustomer || t.description || t.transactionId}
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
