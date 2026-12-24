import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import {
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Contractor & Payments">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let summary: Awaited<ReturnType<typeof summarize>> | null = null;
  let transactions: Awaited<ReturnType<typeof getTransactions>> = [];
  try {
    const [projects, tx, financeReceipts] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinanceReceiptsByProject(),
    ]);
    transactions = tx;
    summary = summarize(projects, tx, financeReceipts);
  } catch (e) {
    console.error("Payments load failed", e);
  }

  if (!summary) {
    return (
      <AppShell user={user} projects={[]} title="Contractor & Payments">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the workbook.
        </div>
      </AppShell>
    );
  }

  // Vendor roll-up across all projects: who was paid what.
  const vendorMap = new Map<string, { paid: number; count: number }>();
  for (const t of transactions) {
    if (t.transactionType !== "Expense") continue;
    const key = t.payeeOrCustomer || t.category || "Unassigned";
    const cur = vendorMap.get(key) ?? { paid: 0, count: 0 };
    cur.paid += t.amount;
    cur.count += 1;
    vendorMap.set(key, cur);
  }
  const vendors = [...vendorMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.paid - a.paid)
    .slice(0, 40);

  return (
    <AppShell
      user={user}
      projects={summary.projects.map((p) => p.project)}
      title="Contractor & Payments"
    >
      <h1 className="text-2xl font-bold text-white">Contractor &amp; Payments</h1>
      <p className="mb-4 text-xs text-slate-400">
        Vendor-wise spend from the transaction ledger. Amounts in ₹.
      </p>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Total expenses", rs(summary.totalExpenses)],
          ["Supplier payments", rs(summary.projects.reduce((s, p) => s + p.supplierPayments, 0))],
          ["Outstanding", rs(summary.projects.reduce((s, p) => s + (p.outstanding ?? 0), 0))],
          ["Vendors", String(vendorMap.size)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {label}
            </p>
            <p className="tabular mt-1 text-lg font-bold text-slate-100">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
        <h2 className="mb-3 text-sm font-bold text-white">Vendor-wise spend</h2>
        {vendors.length === 0 && (
          <p className="text-xs text-slate-500">No expense entries yet.</p>
        )}
        {vendors.map((v) => {
          const max = vendors[0]?.paid || 1;
          return (
            <div key={v.name} className="mb-2 flex items-center gap-3 text-xs">
              <span className="w-32 shrink-0 truncate text-slate-400">{v.name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1e2a3d]">
                <div
                  className="h-full rounded-full bg-emerald-400"
                  style={{ width: `${(v.paid / max) * 100}%` }}
                />
              </div>
              <span className="tabular w-24 shrink-0 text-right text-slate-300">
                {rs(v.paid)}
              </span>
            </div>
          );
        })}
      </section>
    </AppShell>
  );
}
