import { requireUser, canAccessProject } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { getProjects, getTransactions } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { rs } from "@/lib/format";
import { TransactionList } from "@/components/TransactionList";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const user = await requireUser();
  const { project } = await searchParams;

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="Transactions">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let rows: Awaited<ReturnType<typeof getTransactions>> = [];
  let projects: Awaited<ReturnType<typeof getProjects>> = [];
  let failed = false;
  try {
    const [all, ps] = await Promise.all([getTransactions(), getProjects()]);
    projects = ps;
    rows = all
      .filter((t) => canAccessProject(user, t.projectId))
      .sort((a, b) => (a.transactionDate < b.transactionDate ? 1 : -1));
  } catch (e) {
    console.error("History load failed", e);
    failed = true;
  }

  return (
    <AppShell
      user={user}
      projects={projects}
      activeProjectId={project}
      title="Transactions"
    >
      {failed ? (
        <div className="card" style={{ borderColor: "var(--bad)" }}>
          Could not read transactions from the workbook.
        </div>
      ) : (
        <TransactionList rows={rows} projects={projects} initialProject={project ?? ""} />
      )}
    </AppShell>
  );
}
