"use client";

import { rs, pct } from "@/lib/format";
import type { ProjectSummary, Transaction } from "@/types";
import { CategoryBreakdown } from "@/components/CategoryBreakdown";
import { PROJECT_DOCUMENTS, PROJECT_PO, PROJECT_RECEIPTS, documentTotals } from "@/lib/project-documents";
import { PoSection } from "@/components/PoSection";
import { InvoiceSection } from "@/components/InvoiceSection";
import { ReceiptsSection } from "@/components/ReceiptsSection";
import { BalanceSection } from "@/components/BalanceSection";

function Gauge({
  value,
  label,
  sub,
  color = "#10b981",
}: {
  value: string;
  label: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#1e2a3d"
            strokeWidth="10"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray="66 198"
            transform="rotate(135 50 50)"
          />
        </svg>
        <span className="tabular text-lg font-bold text-white">{value}</span>
      </div>
      <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      {sub && <p className="text-center text-[10px] text-slate-500">{sub}</p>}
    </div>
  );
}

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
  const base = summary.project.approvedBudget ?? summary.project.contractValue;
  const used = pct(summary.expenses, base);

  const docs = PROJECT_DOCUMENTS[summary.project.projectId] ?? [];
  const poTotals = documentTotals(docs.filter((d) => d.kind === "PO"));
  const invoiceTotals = documentTotals(docs.filter((d) => d.kind === "Invoice"));
  const po = PROJECT_PO[summary.project.projectId];
  const invoices = docs.filter((d) => d.kind === "Invoice");
  const receipts = PROJECT_RECEIPTS[summary.project.projectId] ?? [];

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

      <div className="grid grid-cols-2 gap-3">
        <Gauge
          value={used === null ? "—" : `${used}%`}
          label="Budget used"
          sub={
            base === null
              ? "no PO value yet"
              : `of ${rs(base)}`
          }
          color={used !== null && used > 100 ? "#fb7185" : "#10b981"}
        />
        <Gauge
          value={String(summary.transactionCount)}
          label="Transactions"
          sub="in the ledger"
          color="#3b82f6"
        />
      </div>

      {po && <PoSection po={po} />}

      {invoices.length > 0 && <InvoiceSection invoices={invoices} />}

      {receipts.length > 0 && (
        <ReceiptsSection
          receipts={receipts}
          invoiced={summary.project.approvedBudget ?? 0}
        />
      )}

      {po && invoices.length > 0 && receipts.length > 0 && (
        <BalanceSection
          poBasic={po.basic}
          invoicedBasic={invoices.reduce((s, d) => s + (d.basic ?? 0), 0)}
          invoicedGst={Math.round(
            invoices.reduce((s, d) => s + (d.basic ?? 0) * 0.18, 0),
          )}
          received={receipts.reduce((s, r) => s + r.amount, 0)}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <Stat
          label="PO value"
          value={rs(summary.project.contractValue)}
        />
        <Stat
          label="Invoice raised"
          value={rs(summary.project.approvedBudget)}
        />
        <Stat label="Expenses" value={rs(summary.expenses)} />
        <Stat label="Customer receipts" value={rs(summary.receipts)} />
        <Stat
          label="Net cash"
          value={rs(summary.netCash)}
          tone={summary.netCash < 0 ? "text-rose-400" : "text-emerald-300"}
        />
        <Stat label="Budget remaining" value={rs(summary.budgetRemaining)} />
        <Stat label="Supplier payments" value={rs(summary.supplierPayments)} />
        <Stat label="Outstanding (unpaid)" value={rs(summary.outstanding)} />
      </div>

      {summary.byCategory.length > 0 && (
        <CategoryBreakdown
          byCategory={summary.byCategory}
          transactions={transactions}
          canEdit={canEdit}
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
