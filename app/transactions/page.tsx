import { requireUser, canAccessProject } from "@/lib/auth/current-user";
import { Shell } from "@/components/Shell";
import { getTransactions } from "@/lib/excel/repository";
import { isConfigured } from "@/lib/env";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <Shell user={user} active="/transactions">
        <div className="card">Workbook not connected.</div>
      </Shell>
    );
  }

  let rows: Awaited<ReturnType<typeof getTransactions>> = [];
  let failed = false;
  try {
    const all = await getTransactions();
    rows = all
      .filter((t) => canAccessProject(user, t.projectId))
      .sort((a, b) => (a.transactionDate < b.transactionDate ? 1 : -1))
      .slice(0, 100);
  } catch (e) {
    console.error("History load failed", e);
    failed = true;
  }

  return (
    <Shell user={user} active="/transactions">
      {failed ? (
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read transactions from the workbook.
        </div>
      ) : (
        <div className="card">
          <h2 className="mb-2 font-bold">Recent transactions</h2>
          {rows.length === 0 && <p className="muted text-sm">No transactions yet.</p>}
          {rows.map((t) => (
            <div
              key={t.transactionId}
              className="flex items-start justify-between gap-3 border-b py-2 text-sm"
              style={{ borderColor: "var(--line)" }}
            >
              <div>
                <p className="font-semibold">
                  {t.transactionDate} · {t.projectName}
                </p>
                <p className="muted text-xs">
                  {t.transactionType}: {t.category}
                  {t.payeeOrCustomer ? ` · ${t.payeeOrCustomer}` : ""}
                  {t.description ? ` · ${t.description}` : ""}
                </p>
                <p className="muted text-xs">
                  {t.transactionId} · {t.reviewStatus}
                </p>
              </div>
              <p
                className="tabular whitespace-nowrap font-bold"
                style={{
                  color: t.transactionType === "Income" ? "var(--good)" : "var(--ink)",
                }}
              >
                {t.transactionType === "Income" ? "+" : "−"}
                {rs(t.amount)}
              </p>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
