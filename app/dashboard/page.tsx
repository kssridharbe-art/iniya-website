import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { PortfolioView } from "@/components/PortfolioView";
import {
  getFinancePoByProject,
  getFinanceReceiptsByProject,
  getProjects,
  getTransactions,
  summarize,
} from "@/lib/data";
import { isConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Project Storage">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let summary;
  try {
    const [projects, transactions, financeReceipts, financePo] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinanceReceiptsByProject(),
      getFinancePoByProject(),
    ]);
    summary = summarize(projects, transactions, financeReceipts, financePo);
  } catch (e) {
    console.error("Dashboard load failed", e);
    return (
      <AppShell user={user} projects={[]} title="Project Storage">
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read the workbook.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      projects={summary.projects.map((p) => p.project)}
      title="Project Storage"
    >
      <PortfolioView summary={summary} />
    </AppShell>
  );
}
