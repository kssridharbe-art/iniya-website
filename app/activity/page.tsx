import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { getProjects, getTransactions } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Activity History">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let rows: Awaited<ReturnType<typeof getTransactions>> = [];
  let projects: Awaited<ReturnType<typeof getProjects>> = [];
  try {
    const [tx, ps] = await Promise.all([getTransactions(), getProjects()]);
    projects = ps;
    rows = tx.sort((a, b) =>
      a.transactionDate < b.transactionDate ? 1 : -1,
    );
  } catch (e) {
    console.error("Activity load failed", e);
  }

  // Group by the person who entered the row.
  const byUser = new Map<string, typeof rows>();
  for (const t of rows) {
    const key = t.enteredBy || "Unknown";
    const list = byUser.get(key) ?? [];
    list.push(t);
    byUser.set(key, list);
  }

  const entries = [...byUser.entries()].sort(
    (a, b) => b[1].length - a[1].length,
  );

  return (
    <AppShell user={user} projects={projects} title="Activity History">
      <h1 className="text-2xl font-bold text-white">Activity History</h1>
      <p className="mb-4 text-xs text-slate-400">
        {rows.length} ledger entries, grouped by who entered them.
      </p>

      <div className="space-y-3">
        {entries.map(([name, list]) => (
          <section
            key={name}
            className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-100">{name}</p>
              <span className="text-[11px] text-slate-500">
                {list.length} entries
              </span>
            </div>
            <div className="mt-2 space-y-1">
              {list.slice(0, 5).map((t) => (
                <div
                  key={t.transactionId}
                  className="flex justify-between gap-3 text-[11px] text-slate-400"
                >
                  <span className="truncate">
                    {t.transactionDate} · {t.projectName} · {t.category}
                  </span>
                  <span className="tabular shrink-0">{rs(t.amount)}</span>
                </div>
              ))}
              {list.length > 5 && (
                <p className="text-[11px] text-slate-600">
                  + {list.length - 5} more
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
